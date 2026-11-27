import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool, withTransaction } from '../db/pool.js';
import type { PublicUser, UserRole } from '../types/auth.js';

export interface UserRecord {
  id: number;
  email: string;
  passwordHash: string | null;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  isActive: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
}

export interface RefreshTokenRecord {
  id: number;
  userId: number;
  tokenHash: string;
  familyId: string;
  replacedByTokenId: number | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string | null;
  full_name: string;
  role: UserRole;
  avatar_url: string | null;
  linkedin_id: string | null;
  is_active: number;
  failed_login_attempts: number;
  locked_until: Date | null;
  deleted_at: Date | null;
  created_at: Date;
}

interface RefreshTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  token_hash: string;
  family_id: string;
  replaced_by_token_id: number | null;
  expires_at: Date;
  revoked_at: Date | null;
}

function mapUserRow(row: UserRow): UserRecord {
  return {
    id: Number(row.id),
    email: row.email,
    passwordHash: row.password_hash,
    fullName: row.full_name,
    role: row.role,
    avatarUrl: row.avatar_url,
    isActive: row.is_active === 1,
    failedLoginAttempts: Number(row.failed_login_attempts),
    lockedUntil: row.locked_until ? new Date(row.locked_until) : null,
    deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
    createdAt: new Date(row.created_at),
  };
}

function mapRefreshTokenRow(row: RefreshTokenRow): RefreshTokenRecord {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    tokenHash: row.token_hash,
    familyId: row.family_id,
    replacedByTokenId: row.replaced_by_token_id ? Number(row.replaced_by_token_id) : null,
    expiresAt: new Date(row.expires_at),
    revokedAt: row.revoked_at ? new Date(row.revoked_at) : null,
  };
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  };
}

export const authRepository = {
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, email, password_hash, full_name, role, avatar_url, linkedin_id,
              is_active, failed_login_attempts, locked_until, deleted_at, created_at
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email],
    );
    return rows.length > 0 ? mapUserRow(rows[0]) : null;
  },

  async findUserById(id: number): Promise<UserRecord | null> {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, email, password_hash, full_name, role, avatar_url, linkedin_id,
              is_active, failed_login_attempts, locked_until, deleted_at, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    return rows.length > 0 ? mapUserRow(rows[0]) : null;
  },

  async findUserByLinkedinId(linkedinId: string): Promise<UserRecord | null> {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, email, password_hash, full_name, role, avatar_url, linkedin_id,
              is_active, failed_login_attempts, locked_until, deleted_at, created_at
       FROM users
       WHERE linkedin_id = ?
       LIMIT 1`,
      [linkedinId],
    );
    return rows.length > 0 ? mapUserRow(rows[0]) : null;
  },

  async createUser(params: {
    email: string;
    passwordHash: string | null;
    fullName: string;
    role: 'seeker' | 'employer';
    linkedinId?: string | null;
    avatarUrl?: string | null;
  }): Promise<UserRecord> {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO users (email, password_hash, full_name, role, linkedin_id, avatar_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        params.email,
        params.passwordHash ?? null,
        params.fullName,
        params.role,
        params.linkedinId ?? null,
        params.avatarUrl ?? null,
      ],
    );
    const created = await this.findUserById(Number(result.insertId));
    if (!created) {
      throw new Error('Failed to retrieve newly created user');
    }
    return created;
  },

  async updateUserLinkedInId(
    userId: number,
    linkedinId: string,
    avatarUrl?: string | null,
  ): Promise<void> {
    await pool.execute(
      `UPDATE users
       SET linkedin_id = ?, avatar_url = COALESCE(?, avatar_url)
       WHERE id = ?`,
      [linkedinId, avatarUrl ?? null, userId],
    );
  },

  async recordFailedLogin(userId: number, maxAttempts: number, lockMinutes: number): Promise<void> {
    await pool.execute(
      `UPDATE users
       SET failed_login_attempts = failed_login_attempts + 1,
           locked_until = CASE
             WHEN failed_login_attempts + 1 >= ?
             THEN DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE)
             ELSE locked_until
           END
       WHERE id = ?`,
      [maxAttempts, lockMinutes, userId],
    );
  },

  async resetFailedLogins(userId: number): Promise<void> {
    await pool.execute(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL
       WHERE id = ?`,
      [userId],
    );
  },

  async insertRefreshToken(params: {
    userId: number;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
  }): Promise<number> {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        params.userId,
        params.tokenHash,
        params.familyId,
        params.expiresAt,
        params.ipAddress,
        params.userAgent ? params.userAgent.slice(0, 255) : null,
      ],
    );
    return Number(result.insertId);
  },

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const [rows] = await pool.execute<RefreshTokenRow[]>(
      `SELECT id, user_id, token_hash, family_id, replaced_by_token_id, expires_at, revoked_at
       FROM refresh_tokens
       WHERE token_hash = ?
       LIMIT 1`,
      [tokenHash],
    );
    return rows.length > 0 ? mapRefreshTokenRow(rows[0]) : null;
  },

  async rotateRefreshToken(params: {
    oldTokenId: number;
    userId: number;
    newTokenHash: string;
    familyId: string;
    expiresAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
  }): Promise<void> {
    await withTransaction(async (conn) => {
      const [insertRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          params.userId,
          params.newTokenHash,
          params.familyId,
          params.expiresAt,
          params.ipAddress,
          params.userAgent ? params.userAgent.slice(0, 255) : null,
        ],
      );

      await conn.execute(
        `UPDATE refresh_tokens
         SET revoked_at = UTC_TIMESTAMP(),
             replaced_by_token_id = ?
         WHERE id = ? AND revoked_at IS NULL`,
        [insertRes.insertId, params.oldTokenId],
      );
    });
  },

  async revokeTokenFamily(familyId: string): Promise<void> {
    await pool.execute(
      `UPDATE refresh_tokens
       SET revoked_at = UTC_TIMESTAMP()
       WHERE family_id = ? AND revoked_at IS NULL`,
      [familyId],
    );
  },

  async revokeRefreshTokenByHash(tokenHash: string): Promise<void> {
    await pool.execute(
      `UPDATE refresh_tokens
       SET revoked_at = UTC_TIMESTAMP()
       WHERE token_hash = ? AND revoked_at IS NULL`,
      [tokenHash],
    );
  },

  async revokeAllUserRefreshTokens(userId: number): Promise<void> {
    await pool.execute(
      `UPDATE refresh_tokens
       SET revoked_at = UTC_TIMESTAMP()
       WHERE user_id = ? AND revoked_at IS NULL`,
      [userId],
    );
  },
};
