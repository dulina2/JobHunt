import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool.js';

interface StatsRow extends RowDataPacket {
  active_jobs: number;
  total_applications: number;
  hired_applications: number;
}

interface EmployerJobMetricRow extends RowDataPacket {
  id: number;
  title: string;
  slug: string;
  status: string;
  city: string;
  company_name: string;
  created_at: Date;
  applicant_count: number;
  hired_count: number;
}

export const employerRepository = {
  async getStats(userId: number) {
    const [rows] = await pool.execute<StatsRow[]>(
      `SELECT
         (SELECT COUNT(*) FROM jobs j JOIN companies c ON j.company_id = c.id WHERE c.owner_user_id = ? AND j.status = 'open') AS active_jobs,
         (SELECT COUNT(*) FROM applications a JOIN jobs j ON a.job_id = j.id JOIN companies c ON j.company_id = c.id WHERE c.owner_user_id = ?) AS total_applications,
         (SELECT COUNT(*) FROM applications a JOIN jobs j ON a.job_id = j.id JOIN companies c ON j.company_id = c.id WHERE c.owner_user_id = ? AND a.status = 'hired') AS hired_applications`,
      [userId, userId, userId],
    );
    const stat = rows[0] || { active_jobs: 0, total_applications: 0, hired_applications: 0 };
    const conversionRate =
      stat.total_applications > 0
        ? Number(((stat.hired_applications / stat.total_applications) * 100).toFixed(1))
        : 0;
    return {
      activeJobs: Number(stat.active_jobs),
      totalApplications: Number(stat.total_applications),
      hiredApplications: Number(stat.hired_applications),
      conversionRate,
    };
  },

  async listEmployerJobs(userId: number, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM jobs j JOIN companies c ON j.company_id = c.id WHERE c.owner_user_id = ?`,
      [userId],
    );
    const total = Number(countRows[0]?.total || 0);

    const [rows] = await pool.execute<EmployerJobMetricRow[]>(
      `SELECT j.id, j.title, j.slug, j.status, j.city, c.name AS company_name, j.created_at,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicant_count,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'hired') AS hired_count
       FROM jobs j
       JOIN companies c ON j.company_id = c.id
       WHERE c.owner_user_id = ?
       ORDER BY j.created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, limit, offset],
    );

    return {
      items: rows.map((r) => ({
        id: Number(r.id),
        title: r.title,
        slug: r.slug,
        status: r.status,
        city: r.city,
        companyName: r.company_name,
        createdAt: new Date(r.created_at).toISOString(),
        applicantCount: Number(r.applicant_count),
        hiredCount: Number(r.hired_count),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },
};
