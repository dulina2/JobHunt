import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import type { RefreshTokenRecord, UserRecord } from '../src/repositories/auth.repository.js';
import { authRepository } from '../src/repositories/auth.repository.js';

interface StoredToken extends RefreshTokenRecord {
  userAgent: string | null;
}

describe('Auth API Integration (/api/v1/auth)', () => {
  const users = new Map<number, UserRecord>();
  const tokens = new Map<string, StoredToken>();
  let nextUserId = 1;
  let nextTokenId = 1;

  beforeEach(() => {
    users.clear();
    tokens.clear();
    nextUserId = 1;
    nextTokenId = 1;

    vi.spyOn(authRepository, 'findUserByEmail').mockImplementation(async (email) => {
      for (const user of users.values()) {
        if (user.email === email) return user;
      }
      return null;
    });

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
      return users.get(id) ?? null;
    });

    vi.spyOn(authRepository, 'createUser').mockImplementation(async (params) => {
      const user: UserRecord = {
        id: nextUserId++,
        email: params.email,
        passwordHash: params.passwordHash,
        fullName: params.fullName,
        role: params.role,
        avatarUrl: null,
        isActive: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        createdAt: new Date(),
      };
      users.set(user.id, user);
      return user;
    });

    vi.spyOn(authRepository, 'recordFailedLogin').mockImplementation(
      async (userId, maxAttempts, lockMinutes) => {
        const user = users.get(userId);
        if (!user) return;
        user.failedLoginAttempts += 1;
        if (user.failedLoginAttempts >= maxAttempts) {
          user.lockedUntil = new Date(Date.now() + lockMinutes * 60 * 1000);
        }
      },
    );

    vi.spyOn(authRepository, 'resetFailedLogins').mockImplementation(async (userId) => {
      const user = users.get(userId);
      if (!user) return;
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
    });

    vi.spyOn(authRepository, 'insertRefreshToken').mockImplementation(async (params) => {
      const id = nextTokenId++;
      tokens.set(params.tokenHash, {
        id,
        userId: params.userId,
        tokenHash: params.tokenHash,
        familyId: params.familyId,
        replacedByTokenId: null,
        expiresAt: params.expiresAt,
        revokedAt: null,
        userAgent: params.userAgent,
      });
      return id;
    });

    vi.spyOn(authRepository, 'findRefreshTokenByHash').mockImplementation(async (hash) => {
      return tokens.get(hash) ?? null;
    });

    vi.spyOn(authRepository, 'rotateRefreshToken').mockImplementation(async (params) => {
      const newId = nextTokenId++;
      tokens.set(params.newTokenHash, {
        id: newId,
        userId: params.userId,
        tokenHash: params.newTokenHash,
        familyId: params.familyId,
        replacedByTokenId: null,
        expiresAt: params.expiresAt,
        revokedAt: null,
        userAgent: params.userAgent,
      });

      for (const token of tokens.values()) {
        if (token.id === params.oldTokenId && token.revokedAt === null) {
          token.revokedAt = new Date();
          token.replacedByTokenId = newId;
        }
      }
    });

    vi.spyOn(authRepository, 'revokeTokenFamily').mockImplementation(async (familyId) => {
      for (const token of tokens.values()) {
        if (token.familyId === familyId && token.revokedAt === null) {
          token.revokedAt = new Date();
        }
      }
    });

    vi.spyOn(authRepository, 'revokeRefreshTokenByHash').mockImplementation(async (hash) => {
      const token = tokens.get(hash);
      if (token && token.revokedAt === null) {
        token.revokedAt = new Date();
      }
    });
  });

  it('registers a user, accesses /me, rotates refresh token, detects token reuse, and logs out', async () => {
    const app = createApp();
    const agent = request.agent(app);

    // 1. Register
    const regRes = await agent.post('/api/v1/auth/register').send({
      email: 'seeker@jobhunt.lk',
      fullName: 'Kavindi Rajapaksa',
      password: 'Valid#Password2026',
      role: 'seeker',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.email).toBe('seeker@jobhunt.lk');
    expect(regRes.body.data.user.passwordHash).toBeUndefined();
    expect(regRes.body.data.accessToken).toBeTypeOf('string');
    expect(regRes.headers['set-cookie']).toBeDefined();

    const accessToken1 = regRes.body.data.accessToken as string;
    const csrfToken1 = regRes.body.data.csrfToken as string;
    const initialCookies = regRes.headers['set-cookie'] as unknown as string[];

    // 2. Access protected /me endpoint
    const meRes = await agent.get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken1}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.role).toBe('seeker');

    // 3. Reject refresh without CSRF token
    const badCsrfRes = await agent.post('/api/v1/auth/refresh');
    expect(badCsrfRes.status).toBe(403);

    // 4. Refresh with valid CSRF rotates refresh cookie & issues new access token
    const refreshRes = await agent.post('/api/v1/auth/refresh').set('X-CSRF-Token', csrfToken1);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTypeOf('string');

    const csrfToken2 = refreshRes.body.data.csrfToken as string;

    // 5. Reuse detection: replaying the OLD refresh cookie revokes the whole family
    const staleRefreshCookie = initialCookies.find((c) => c.startsWith('jobhunt_refresh_token='));
    const csrfCookie = initialCookies.find((c) => c.startsWith('jobhunt_csrf='));
    expect(staleRefreshCookie).toBeDefined();

    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [staleRefreshCookie!, csrfCookie!])
      .set('X-CSRF-Token', csrfToken1);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('TOKEN_REUSED');

    // Subsequent refresh using the rotated token also fails because the family was revoked
    const postRevokeRes = await agent.post('/api/v1/auth/refresh').set('X-CSRF-Token', csrfToken2);
    expect(postRevokeRes.status).toBe(401);

    // 6. Login again & logout cleanly
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'seeker@jobhunt.lk',
      password: 'Valid#Password2026',
    });
    expect(loginRes.status).toBe(200);

    const logoutRes = await agent
      .post('/api/v1/auth/logout')
      .set('X-CSRF-Token', loginRes.body.data.csrfToken);
    expect(logoutRes.status).toBe(200);
  });

  it('locks account after 5 consecutive failed login attempts and rejects admin registration', async () => {
    const app = createApp();

    const adminAttempt = await request(app).post('/api/v1/auth/register').send({
      email: 'evil@jobhunt.lk',
      fullName: 'Evil User',
      password: 'Valid#Password2026',
      role: 'admin',
    });
    expect(adminAttempt.status).toBe(400);

    await request(app).post('/api/v1/auth/register').send({
      email: 'locktest@jobhunt.lk',
      fullName: 'Lock Test',
      password: 'Valid#Password2026',
      role: 'employer',
    });

    for (let i = 0; i < 5; i++) {
      const badLogin = await request(app).post('/api/v1/auth/login').send({
        email: 'locktest@jobhunt.lk',
        password: 'Wrong#Password999',
      });
      expect(badLogin.status).toBe(401);
    }

    // 6th attempt even with correct password is locked
    const lockedRes = await request(app).post('/api/v1/auth/login').send({
      email: 'locktest@jobhunt.lk',
      password: 'Valid#Password2026',
    });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.error.code).toBe('ACCOUNT_LOCKED');
  });
});
