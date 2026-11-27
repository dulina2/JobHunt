import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool.js';

export const adminRepository = {
  async listAllJobs(page: number, limit: number) {
    const offset = (page - 1) * limit;
    const [countRows] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) as total FROM jobs');
    const total = Number(countRows[0]?.total || 0);

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT j.id, j.title, j.status, j.city, c.name AS company_name, j.created_at, u.email AS posted_by
       FROM jobs j
       JOIN companies c ON j.company_id = c.id
       JOIN users u ON j.posted_by_user_id = u.id
       ORDER BY j.created_at DESC
       LIMIT ? OFFSET ?`,
      [limit, offset],
    );

    return {
      items: rows.map((r) => ({
        id: Number(r.id),
        title: r.title,
        status: r.status,
        city: r.city,
        companyName: r.company_name,
        postedBy: r.posted_by,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  },

  async updateJobStatus(jobId: number, status: string) {
    await pool.execute('UPDATE jobs SET status = ? WHERE id = ?', [status, jobId]);
  },

  async listAllCompanies() {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT c.id, c.name, c.slug, c.is_verified, c.created_at, u.email AS owner_email
       FROM companies c
       JOIN users u ON c.owner_user_id = u.id
       ORDER BY c.created_at DESC`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      slug: r.slug,
      isVerified: r.is_verified === 1,
      ownerEmail: r.owner_email,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  },

  async updateCompanyVerification(companyId: number, isVerified: boolean) {
    await pool.execute('UPDATE companies SET is_verified = ? WHERE id = ?', [
      isVerified ? 1 : 0,
      companyId,
    ]);
  },

  async listAuditLogs(limit = 50) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT al.id, al.user_id, al.action, al.entity_type, al.entity_id, al.details, al.ip_address, al.created_at, u.email AS user_email
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ORDER BY al.created_at DESC
       LIMIT ?`,
      [limit],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      userId: r.user_id ? Number(r.user_id) : null,
      userEmail: r.user_email || 'System',
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id ? Number(r.entity_id) : null,
      details: r.details,
      ipAddress: r.ip_address,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  },

  async logAction(params: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: number | null;
    details?: string;
    ipAddress?: string | null;
  }) {
    await pool.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        params.userId ?? null,
        params.action,
        params.entityType,
        params.entityId ?? null,
        params.details ?? null,
        params.ipAddress ?? null,
      ],
    );
  },
};
