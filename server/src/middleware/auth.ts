import type { RequestHandler } from 'express';
import { authRepository } from '../repositories/auth.repository.js';
import type { AuthenticatedUser, UserRole } from '../types/auth.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const authHeader = req.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const claims = verifyAccessToken(token);
  const user = await authRepository.findUserById(claims.id);

  if (!user || !user.isActive || user.deletedAt !== null) {
    throw new AppError('Session is no longer valid', 401, 'UNAUTHORIZED');
  }

  req.user = {
    id: user.id,
    email: user.email,
    role: user.role,
  };

  next();
});

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
      return;
    }

    next();
  };
}

export function assertOwnership(ownerUserId: number, actor: AuthenticatedUser): void {
  if (actor.role === 'admin') {
    return;
  }
  if (ownerUserId !== actor.id) {
    throw new AppError('You do not own this resource', 403, 'FORBIDDEN');
  }
}
