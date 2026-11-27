import crypto from 'crypto';
import { env } from '../config/env.js';
import { authRepository, toPublicUser } from '../repositories/auth.repository.js';
import type { PublicUser, RequestMeta } from '../types/auth.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { hashPassword, verifyDummyPassword, verifyPassword } from '../utils/password.js';
import { generateRefreshToken, hashOpaqueToken, signAccessToken } from '../utils/tokens.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export interface AuthSessionResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

function getRefreshExpiryDate(): Date {
  return new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
}

export const authService = {
  async register(input: RegisterInput, meta: RequestMeta): Promise<AuthSessionResult> {
    const existing = await authRepository.findUserByEmail(input.email);
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await authRepository.createUser({
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      role: input.role,
    });

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    const { rawToken, tokenHash } = generateRefreshToken();
    const familyId = crypto.randomUUID();
    const refreshExpiresAt = getRefreshExpiryDate();

    await authRepository.insertRefreshToken({
      userId: user.id,
      tokenHash,
      familyId,
      expiresAt: refreshExpiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: rawToken,
      refreshExpiresAt,
    };
  },

  async login(input: LoginInput, meta: RequestMeta): Promise<AuthSessionResult> {
    const user = await authRepository.findUserByEmail(input.email);

    if (!user || !user.passwordHash || user.deletedAt !== null) {
      await verifyDummyPassword(input.password);
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError('Account is disabled. Contact support.', 403, 'ACCOUNT_DISABLED');
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new AppError(
        'Too many failed login attempts. Please try again in 15 minutes.',
        423,
        'ACCOUNT_LOCKED',
      );
    }

    const isMatch = await verifyPassword(user.passwordHash, input.password);
    if (!isMatch) {
      await authRepository.recordFailedLogin(user.id, MAX_FAILED_ATTEMPTS, LOCKOUT_MINUTES);
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await authRepository.resetFailedLogins(user.id);
    }

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    const { rawToken, tokenHash } = generateRefreshToken();
    const familyId = crypto.randomUUID();
    const refreshExpiresAt = getRefreshExpiryDate();

    await authRepository.insertRefreshToken({
      userId: user.id,
      tokenHash,
      familyId,
      expiresAt: refreshExpiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: rawToken,
      refreshExpiresAt,
    };
  },

  async refreshSession(
    rawRefreshToken: string | undefined,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new AppError('Refresh token is missing', 401, 'MISSING_REFRESH_TOKEN');
    }

    const tokenHash = hashOpaqueToken(rawRefreshToken);
    const stored = await authRepository.findRefreshTokenByHash(tokenHash);

    if (!stored) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    // Reuse detection: if a revoked token is presented again, revoke its entire token family
    if (stored.revokedAt !== null) {
      logger.warn('Refresh token reuse detected; revoking token family', {
        userId: stored.userId,
        familyId: stored.familyId,
      });
      await authRepository.revokeTokenFamily(stored.familyId);
      throw new AppError(
        'Refresh token reuse detected. Please sign in again.',
        401,
        'TOKEN_REUSED',
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await authRepository.revokeRefreshTokenByHash(tokenHash);
      throw new AppError('Refresh token expired. Please sign in again.', 401, 'REFRESH_EXPIRED');
    }

    const user = await authRepository.findUserById(stored.userId);
    if (!user || !user.isActive || user.deletedAt !== null) {
      await authRepository.revokeTokenFamily(stored.familyId);
      throw new AppError('User account is no longer active', 401, 'ACCOUNT_INACTIVE');
    }

    const { rawToken: newRawToken, tokenHash: newTokenHash } = generateRefreshToken();
    const refreshExpiresAt = getRefreshExpiryDate();

    await authRepository.rotateRefreshToken({
      oldTokenId: stored.id,
      userId: user.id,
      newTokenHash,
      familyId: stored.familyId,
      expiresAt: refreshExpiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: newRawToken,
      refreshExpiresAt,
    };
  },

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    const tokenHash = hashOpaqueToken(rawRefreshToken);
    await authRepository.revokeRefreshTokenByHash(tokenHash);
  },

  async getCurrentUser(userId: number): Promise<PublicUser> {
    const user = await authRepository.findUserById(userId);
    if (!user || !user.isActive || user.deletedAt !== null) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    return toPublicUser(user);
  },

  getLinkedInAuthUrl(redirectUri: string): { url: string; state: string } {
    if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET) {
      throw new AppError(
        'LinkedIn authentication is not configured',
        400,
        'LINKEDIN_NOT_CONFIGURED',
      );
    }
    const state = crypto.randomBytes(16).toString('hex');
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: env.LINKEDIN_CLIENT_ID,
      redirect_uri:
        redirectUri ||
        env.LINKEDIN_REDIRECT_URI ||
        'http://localhost:3000/api/v1/auth/linkedin/callback',
      scope: 'openid profile email',
      state,
    });
    const url = `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
    return { url, state };
  },

  async handleLinkedInCallback(
    code: string,
    redirectUri: string,
    meta: RequestMeta,
  ): Promise<AuthSessionResult> {
    if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET) {
      throw new AppError(
        'LinkedIn authentication is not configured',
        400,
        'LINKEDIN_NOT_CONFIGURED',
      );
    }

    const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri:
          redirectUri ||
          env.LINKEDIN_REDIRECT_URI ||
          'http://localhost:3000/api/v1/auth/linkedin/callback',
        client_id: env.LINKEDIN_CLIENT_ID,
        client_secret: env.LINKEDIN_CLIENT_SECRET,
      }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      logger.error('Failed to exchange LinkedIn authorization code', {
        status: tokenRes.status,
        errText,
      });
      throw new AppError('Failed to authenticate with LinkedIn', 401, 'LINKEDIN_AUTH_FAILED');
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new AppError('Invalid token response from LinkedIn', 401, 'LINKEDIN_TOKEN_INVALID');
    }

    const userinfoRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userinfoRes.ok) {
      throw new AppError('Failed to fetch LinkedIn user profile', 401, 'LINKEDIN_PROFILE_FAILED');
    }

    const profile = (await userinfoRes.json()) as {
      sub: string;
      email: string;
      name?: string;
      given_name?: string;
      family_name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email) {
      throw new AppError(
        'Incomplete profile information received from LinkedIn',
        400,
        'LINKEDIN_PROFILE_INCOMPLETE',
      );
    }

    const email = profile.email.toLowerCase().trim();
    const fullName =
      profile.name ||
      [profile.given_name, profile.family_name].filter(Boolean).join(' ') ||
      'LinkedIn User';
    const avatarUrl = profile.picture || null;
    const linkedinId = profile.sub;

    let user = await authRepository.findUserByLinkedinId(linkedinId);
    if (!user) {
      user = await authRepository.findUserByEmail(email);
      if (user) {
        await authRepository.updateUserLinkedInId(user.id, linkedinId, avatarUrl);
        user = await authRepository.findUserById(user.id);
      } else {
        user = await authRepository.createUser({
          email,
          passwordHash: null,
          fullName,
          role: 'seeker',
          linkedinId,
          avatarUrl,
        });
      }
    }

    if (!user || !user.isActive || user.deletedAt !== null) {
      throw new AppError('User account is disabled or inactive', 403, 'ACCOUNT_INACTIVE');
    }

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    const { rawToken, tokenHash } = generateRefreshToken();
    const familyId = crypto.randomUUID();
    const refreshExpiresAt = getRefreshExpiryDate();

    await authRepository.insertRefreshToken({
      userId: user.id,
      tokenHash,
      familyId,
      expiresAt: refreshExpiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: rawToken,
      refreshExpiresAt,
    };
  },
};
