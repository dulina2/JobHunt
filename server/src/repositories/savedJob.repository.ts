import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool.js';
import type { SavedJobItem } from '../types/applications.js';
import type { ExperienceLevel, JobStatus, JobType, Skill, WorkMode } from '../types/jobs.js';

interface SavedJobRow extends RowDataPacket {
  saved_at: Date;
  id: number;
  company_id: number;
  posted_by_user_id: number;
  title: string;
  slug: string;
  description: string;
  job_type: JobType;
  work_mode: WorkMode;
  experience_level: ExperienceLevel;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  location_address: string;
  city: string;
  country: string;
  latitude: string | number | null;
  longitude: string | number | null;
  status: JobStatus;
  posted_at: Date;
  expires_at: Date | null;
  created_at: Date;
  updated_at: Date;
  company_name: string;
  company_slug: string;
  company_logo_url: string | null;
  company_is_verified: number;
}

interface SavedJobIdRow extends RowDataPacket {
  job_id: number;
}

interface JobSkillRow extends RowDataPacket {
  job_id: number;
  id: number;
  name: string;
  slug: string;
}

export const savedJobRepository = {
  async listIdsByUser(userId: number): Promise<number[]> {
    const [rows] = await pool.execute<SavedJobIdRow[]>(
      `SELECT sj.job_id
       FROM saved_jobs sj
       INNER JOIN jobs j ON j.id = sj.job_id
       WHERE sj.user_id = ? AND j.status != 'removed'
       ORDER BY sj.created_at DESC`,
      [userId],
    );
    return rows.map((row) => Number(row.job_id));
  },

  async listByUser(userId: number): Promise<SavedJobItem[]> {
    const [rows] = await pool.execute<SavedJobRow[]>(
      `SELECT sj.created_at AS saved_at,
              j.id, j.company_id, j.posted_by_user_id, j.title, j.slug, j.description,
              j.job_type, j.work_mode, j.experience_level, j.salary_min, j.salary_max,
              j.salary_currency, j.location_address, j.city, j.country, j.latitude, j.longitude,
              j.status, j.posted_at, j.expires_at, j.created_at, j.updated_at,
              c.name AS company_name, c.slug AS company_slug, c.logo_url AS company_logo_url,
              c.is_verified AS company_is_verified
       FROM saved_jobs sj
       INNER JOIN jobs j ON j.id = sj.job_id
       INNER JOIN companies c ON c.id = j.company_id
       WHERE sj.user_id = ? AND j.status != 'removed'
       ORDER BY sj.created_at DESC`,
      [userId],
    );

    if (rows.length === 0) {
      return [];
    }

    const jobIds = rows.map((r) => Number(r.id));
    const placeholders = jobIds.map(() => '?').join(', ');
    const [skillRows] = await pool.execute<JobSkillRow[]>(
      `SELECT js.job_id, s.id, s.name, s.slug
       FROM job_skills js
       INNER JOIN skills s ON s.id = js.skill_id
       WHERE js.job_id IN (${placeholders})
       ORDER BY s.name ASC`,
      jobIds,
    );

    const skillsByJob = new Map<number, Skill[]>();
    for (const s of skillRows) {
      const jid = Number(s.job_id);
      const list = skillsByJob.get(jid) ?? [];
      list.push({ id: Number(s.id), name: s.name, slug: s.slug });
      skillsByJob.set(jid, list);
    }

    return rows.map((row) => {
      const id = Number(row.id);
      return {
        jobId: id,
        savedAt: new Date(row.saved_at).toISOString(),
        job: {
          id,
          companyId: Number(row.company_id),
          postedByUserId: Number(row.posted_by_user_id),
          title: row.title,
          slug: row.slug,
          description: row.description,
          jobType: row.job_type,
          workMode: row.work_mode,
          experienceLevel: row.experience_level,
          salaryMin: row.salary_min !== null ? Number(row.salary_min) : null,
          salaryMax: row.salary_max !== null ? Number(row.salary_max) : null,
          salaryCurrency: row.salary_currency,
          locationAddress: row.location_address,
          city: row.city,
          country: row.country,
          latitude: row.latitude !== null ? Number(row.latitude) : null,
          longitude: row.longitude !== null ? Number(row.longitude) : null,
          status: row.status,
          postedAt: new Date(row.posted_at).toISOString(),
          expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
          createdAt: new Date(row.created_at).toISOString(),
          updatedAt: new Date(row.updated_at).toISOString(),
          company: {
            id: Number(row.company_id),
            name: row.company_name,
            slug: row.company_slug,
            logoUrl: row.company_logo_url,
            isVerified: row.company_is_verified === 1,
          },
          skills: skillsByJob.get(id) ?? [],
        },
      };
    });
  },

  async save(userId: number, jobId: number): Promise<void> {
    await pool.execute('INSERT IGNORE INTO saved_jobs (user_id, job_id) VALUES (?, ?)', [
      userId,
      jobId,
    ]);
  },

  async unsave(userId: number, jobId: number): Promise<boolean> {
    const [result] = await pool.execute('DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?', [
      userId,
      jobId,
    ]);
    return (result as { affectedRows: number }).affectedRows > 0;
  },
};
