import crypto from 'crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AccessTokenPayload, AuthenticatedUser, UserRole } from '../types/auth.js';
import { AppError } from './AppError.js';

const JWT_ISSUER = 'jobhunt-api';
const JWT_AUDIENCE = 'jobhunt-client';

export function signAccessToken(user: AuthenticatedUser): string {
  const payload: AccessTokenPayload = {
    sub: String(user.id),
    email: user.email,
    role: user.role,
    type: 'access',
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function verifyAccessToken(token: string): AuthenticatedUser {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (typeof decoded === 'string' || decoded.type !== 'access' || !decoded.sub) {
      throw new AppError('Invalid access token', 401, 'INVALID_TOKEN');
    }

    const userId = Number(decoded.sub);
    const role = decoded.role as UserRole;
    const email = decoded.email as string;

    if (!Number.isInteger(userId) || userId <= 0 || !email || !role) {
      throw new AppError('Invalid access token payload', 401, 'INVALID_TOKEN');
    }

    return { id: userId, email, role };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Access token is invalid or expired', 401, 'INVALID_TOKEN');
  }
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateRefreshToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(48).toString('base64url');
  return {
    rawToken,
    tokenHash: hashOpaqueToken(rawToken),
  };
}

export function signCsrfToken(): string {
  const nonce = crypto.randomBytes(24).toString('base64url');
  const signature = crypto.createHmac('sha256', env.CSRF_SECRET).update(nonce).digest('base64url');
  return `${nonce}.${signature}`;
}

export function verifyCsrfTokenPair(
  cookieToken: string | undefined,
  headerToken: string | undefined,
): boolean {
  if (!cookieToken || !headerToken) {
    return false;
  }

  const cookieBuf = Buffer.from(cookieToken, 'utf8');
  const headerBuf = Buffer.from(headerToken, 'utf8');
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return false;
  }

  const parts = cookieToken.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }

  const expectedSig = crypto
    .createHmac('sha256', env.CSRF_SECRET)
    .update(parts[0])
    .digest('base64url');

  const sigBuf = Buffer.from(parts[1], 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}
