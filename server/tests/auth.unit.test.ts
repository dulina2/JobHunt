import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { assertOwnership, requireRole } from '../src/middleware/auth.js';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import {
  generateRefreshToken,
  signAccessToken,
  signCsrfToken,
  verifyAccessToken,
  verifyCsrfTokenPair,
} from '../src/utils/tokens.js';
import { loginSchema, registerSchema } from '../src/validators/auth.validator.js';

describe('Auth Validators', () => {
  it('accepts valid seeker registration and normalizes email', () => {
    const result = registerSchema.safeParse({
      email: '  Dulina@Example.COM ',
      fullName: 'Dulina Hansaja',
      password: 'Strong#Password123',
      role: 'seeker',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('dulina@example.com');
      expect(result.data.role).toBe('seeker');
    }
  });

  it('rejects self-registration as admin and unknown fields', () => {
    const adminAttempt = registerSchema.safeParse({
      email: 'attacker@example.com',
      fullName: 'Attacker',
      password: 'Strong#Password123',
      role: 'admin',
    });
    expect(adminAttempt.success).toBe(false);

    const extraFieldAttempt = loginSchema.safeParse({
      email: 'user@example.com',
      password: 'Strong#Password123',
      isAdmin: true,
    });
    expect(extraFieldAttempt.success).toBe(false);
  });

  it('rejects weak passwords and passwords containing email username', () => {
    const weak = registerSchema.safeParse({
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'password123',
    });
    expect(weak.success).toBe(false);

    const containsEmail = registerSchema.safeParse({
      email: 'dulina@example.com',
      fullName: 'Dulina',
      password: 'MyDulina#12345',
    });
    expect(containsEmail.success).toBe(false);
  });
});

describe('Password Hashing & Tokens', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('Secure#Pass99');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'Secure#Pass99')).toBe(true);
    expect(await verifyPassword(hash, 'Wrong#Pass99')).toBe(false);
  });

  it('signs and verifies short-lived JWT access tokens', () => {
    const token = signAccessToken({ id: 42, email: 'user@jobhunt.lk', role: 'employer' });
    const claims = verifyAccessToken(token);
    expect(claims).toEqual({ id: 42, email: 'user@jobhunt.lk', role: 'employer' });
    expect(() => verifyAccessToken(`${token}tamper`)).toThrow();
  });

  it('generates opaque refresh tokens with SHA-256 hashes and valid CSRF token pairs', () => {
    const { rawToken, tokenHash } = generateRefreshToken();
    expect(rawToken.length).toBeGreaterThan(40);
    expect(tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const csrf = signCsrfToken();
    expect(verifyCsrfTokenPair(csrf, csrf)).toBe(true);
    expect(verifyCsrfTokenPair(csrf, `${csrf}x`)).toBe(false);
    expect(verifyCsrfTokenPair(undefined, csrf)).toBe(false);
  });
});

describe('RBAC & Ownership Middleware', () => {
  it('enforces allowed roles cleanly', () => {
    const next = vi.fn() as unknown as NextFunction;
    const middleware = requireRole('employer', 'admin');

    const reqSeeker = { user: { id: 1, email: 's@test.lk', role: 'seeker' } } as Request;
    middleware(reqSeeker, {} as Response, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));

    const nextAllowed = vi.fn() as unknown as NextFunction;
    const reqEmployer = { user: { id: 2, email: 'e@test.lk', role: 'employer' } } as Request;
    middleware(reqEmployer, {} as Response, nextAllowed);
    expect(nextAllowed).toHaveBeenCalledWith();
  });

  it('enforces resource ownership unless actor is admin', () => {
    expect(() => assertOwnership(10, { id: 11, email: 'e@test.lk', role: 'employer' })).toThrow();
    expect(() =>
      assertOwnership(10, { id: 10, email: 'e@test.lk', role: 'employer' }),
    ).not.toThrow();
    expect(() => assertOwnership(10, { id: 99, email: 'a@test.lk', role: 'admin' })).not.toThrow();
  });
});
