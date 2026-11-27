import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool, withTransaction } from '../db/pool.js';
import type {
  ApplicationEvent,
  ApplicationItem,
  ApplicationResumeDownload,
  ApplicationStatus,
} from '../types/applications.js';
import type { ExperienceLevel, JobType, WorkMode } from '../types/jobs.js';

interface ApplicationRow extends RowDataPacket {
  id: number;
  job_id: number;
  user_id: number;
  status: ApplicationStatus;
  cover_letter: string | null;
  resume_storage_key: string | null;
  resume_original_name: string | null;
  resume_mime_type: string | null;
  resume_size_bytes: number | null;
  seeker_notes: string | null;
  applied_at: Date | null;
  created_at: Date;
  updated_at: Date;
  job_company_id: number;
  job_title: string;
  job_slug: string;
  job_type: JobType;
  job_work_mode: WorkMode;
  job_experience_level: ExperienceLevel;
  job_salary_min: number | null;
  job_salary_max: number | null;
  job_salary_currency: string;
  job_city: string;
  job_country: string;
  job_status: 'open' | 'closed' | 'removed';
  job_posted_at: Date;
  company_name: string;
  company_slug: string;
  company_logo_url: string | null;
  company_is_verified: number;
}

interface ApplicationEventRow extends RowDataPacket {
  id: number;
  application_id: number;
  actor_user_id: number | null;
  actor_name: string | null;
  from_status: ApplicationStatus | null;
  to_status: ApplicationStatus;
  note: string | null;
  created_at: Date;
}

interface ResumeDownloadRow extends RowDataPacket {
  application_id: number;
  user_id: number;
  company_owner_user_id: number;
  resume_storage_key: string | null;
  resume_original_name: string | null;
  resume_mime_type: string | null;
}

interface StorageKeyRow extends RowDataPacket {
  resume_storage_key: string | null;
}

const APPLICATION_SELECT_BASE = `
  SELECT a.id, a.job_id, a.user_id, a.status, a.cover_letter,
         a.resume_storage_key, a.resume_original_name, a.resume_mime_type, a.resume_size_bytes,
         a.seeker_notes, a.applied_at, a.created_at, a.updated_at,
         j.company_id AS job_company_id, j.title AS job_title, j.slug AS job_slug,
         j.job_type AS job_type, j.work_mode AS job_work_mode, j.experience_level AS job_experience_level,
         j.salary_min AS job_salary_min, j.salary_max AS job_salary_max,
         j.salary_currency AS job_salary_currency, j.city AS job_city, j.country AS job_country,
         j.status AS job_status, j.posted_at AS job_posted_at,
         c.name AS company_name, c.slug AS company_slug, c.logo_url AS company_logo_url,
         c.is_verified AS company_is_verified
  FROM applications a
  INNER JOIN jobs j ON j.id = a.job_id
  INNER JOIN companies c ON c.id = j.company_id
`;

function mapApplicationRow(row: ApplicationRow, events: ApplicationEvent[]): ApplicationItem {
  return {
    id: Number(row.id),
    jobId: Number(row.job_id),
    userId: Number(row.user_id),
    status: row.status,
    coverLetter: row.cover_letter,
    hasResume: Boolean(row.resume_storage_key),
    resumeOriginalName: row.resume_original_name,
    resumeMimeType: row.resume_mime_type,
    resumeSizeBytes: row.resume_size_bytes !== null ? Number(row.resume_size_bytes) : null,
    seekerNotes: row.seeker_notes,
    appliedAt: row.applied_at ? new Date(row.applied_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    job: {
      id: Number(row.job_id),
      companyId: Number(row.job_company_id),
      title: row.job_title,
      slug: row.job_slug,
      jobType: row.job_type,
      workMode: row.job_work_mode,
      experienceLevel: row.job_experience_level,
      salaryMin: row.job_salary_min !== null ? Number(row.job_salary_min) : null,
      salaryMax: row.job_salary_max !== null ? Number(row.job_salary_max) : null,
      salaryCurrency: row.job_salary_currency,
      city: row.job_city,
      country: row.job_country,
      status: row.job_status,
      postedAt: new Date(row.job_posted_at).toISOString(),
      company: {
        id: Number(row.job_company_id),
        name: row.company_name,
        slug: row.company_slug,
        logoUrl: row.company_logo_url,
        isVerified: row.company_is_verified === 1,
      },
    },
    events,
  };
}

async function fetchEventsMap(applicationIds: number[]): Promise<Map<number, ApplicationEvent[]>> {
  const map = new Map<number, ApplicationEvent[]>();
  if (applicationIds.length === 0) {
    return map;
  }

  const placeholders = applicationIds.map(() => '?').join(', ');
  const [rows] = await pool.execute<ApplicationEventRow[]>(
    `SELECT ae.id, ae.application_id, ae.actor_user_id, u.full_name AS actor_name,
            ae.from_status, ae.to_status, ae.note, ae.created_at
     FROM application_events ae
     LEFT JOIN users u ON u.id = ae.actor_user_id
     WHERE ae.application_id IN (${placeholders})
     ORDER BY ae.created_at ASC, ae.id ASC`,
    applicationIds,
  );

  for (const row of rows) {
    const appId = Number(row.application_id);
    const list = map.get(appId) ?? [];
    list.push({
      id: Number(row.id),
      applicationId: appId,
      actorUserId: row.actor_user_id !== null ? Number(row.actor_user_id) : null,
      actorName: row.actor_name,
      fromStatus: row.from_status,
      toStatus: row.to_status,
      note: row.note,
      createdAt: new Date(row.created_at).toISOString(),
    });
    map.set(appId, list);
  }

  return map;
}

export const applicationRepository = {
  async listByUser(userId: number): Promise<ApplicationItem[]> {
    const [rows] = await pool.execute<ApplicationRow[]>(
      `${APPLICATION_SELECT_BASE}
       WHERE a.user_id = ?
       ORDER BY a.updated_at DESC, a.id DESC`,
      [userId],
    );

    const eventsMap = await fetchEventsMap(rows.map((r) => Number(r.id)));
    return rows.map((row) => mapApplicationRow(row, eventsMap.get(Number(row.id)) ?? []));
  },

  async findById(id: number): Promise<ApplicationItem | null> {
    const [rows] = await pool.execute<ApplicationRow[]>(
      `${APPLICATION_SELECT_BASE}
       WHERE a.id = ?
       LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return null;
    }

    const eventsMap = await fetchEventsMap([Number(rows[0].id)]);
    return mapApplicationRow(rows[0], eventsMap.get(Number(rows[0].id)) ?? []);
  },

  async findByUserAndJob(userId: number, jobId: number): Promise<ApplicationItem | null> {
    const [rows] = await pool.execute<ApplicationRow[]>(
      `${APPLICATION_SELECT_BASE}
       WHERE a.user_id = ? AND a.job_id = ?
       LIMIT 1`,
      [userId, jobId],
    );
    if (rows.length === 0) {
      return null;
    }

    const eventsMap = await fetchEventsMap([Number(rows[0].id)]);
    return mapApplicationRow(rows[0], eventsMap.get(Number(rows[0].id)) ?? []);
  },

  async findResumeByApplicationId(
    applicationId: number,
  ): Promise<ApplicationResumeDownload | null> {
    const [rows] = await pool.execute<ResumeDownloadRow[]>(
      `SELECT a.id AS application_id, a.user_id, c.owner_user_id AS company_owner_user_id,
              a.resume_storage_key, a.resume_original_name, a.resume_mime_type
       FROM applications a
       INNER JOIN jobs j ON j.id = a.job_id
       INNER JOIN companies c ON c.id = j.company_id
       WHERE a.id = ?
       LIMIT 1`,
      [applicationId],
    );

    if (rows.length === 0 || !rows[0].resume_storage_key) {
      return null;
    }

    return {
      applicationId: Number(rows[0].application_id),
      userId: Number(rows[0].user_id),
      companyOwnerUserId: Number(rows[0].company_owner_user_id),
      storageKey: rows[0].resume_storage_key,
      originalName: rows[0].resume_original_name || 'resume.pdf',
      mimeType: rows[0].resume_mime_type || 'application/pdf',
    };
  },

  async createWithEvent(params: {
    jobId: number;
    userId: number;
    status: 'saved' | 'applied';
    coverLetter: string | null;
    resumeStorageKey: string | null;
    resumeOriginalName: string | null;
    resumeMimeType: string | null;
    resumeSizeBytes: number | null;
    seekerNotes: string | null;
    eventNote: string;
  }): Promise<ApplicationItem> {
    const applicationId = await withTransaction(async (conn) => {
      const appliedAt = params.status === 'applied' ? new Date() : null;
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO applications (
           job_id, user_id, status, cover_letter,
           resume_storage_key, resume_original_name, resume_mime_type, resume_size_bytes,
           seeker_notes, applied_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          params.jobId,
          params.userId,
          params.status,
          params.coverLetter,
          params.resumeStorageKey,
          params.resumeOriginalName,
          params.resumeMimeType,
          params.resumeSizeBytes,
          params.seekerNotes,
          appliedAt,
        ],
      );

      const createdId = Number(result.insertId);
      await conn.execute(
        `INSERT INTO application_events (application_id, actor_user_id, from_status, to_status, note)
         VALUES (?, ?, NULL, ?, ?)`,
        [createdId, params.userId, params.status, params.eventNote],
      );

      return createdId;
    });

    const created = await this.findById(applicationId);
    if (!created) {
      throw new Error('Failed to load newly created application');
    }
    return created;
  },

  async updateBySeeker(params: {
    id: number;
    actorUserId: number;
    previousStatus: ApplicationStatus;
    nextStatus?: ApplicationStatus;
    seekerNotes?: string | null;
    eventNote?: string;
  }): Promise<ApplicationItem | null> {
    await withTransaction(async (conn) => {
      const sets: string[] = [];
      const values: Array<string | number | Date | null> = [];

      const effectiveStatus = params.nextStatus ?? params.previousStatus;
      const statusChanged =
        params.nextStatus !== undefined && params.nextStatus !== params.previousStatus;

      if (statusChanged && params.nextStatus !== undefined) {
        sets.push('status = ?');
        values.push(params.nextStatus);
        if (params.nextStatus !== 'saved') {
          sets.push('applied_at = COALESCE(applied_at, UTC_TIMESTAMP())');
        }
      }

      if (params.seekerNotes !== undefined) {
        sets.push('seeker_notes = ?');
        values.push(params.seekerNotes);
      }

      if (sets.length > 0) {
        values.push(params.id);
        await conn.execute(`UPDATE applications SET ${sets.join(', ')} WHERE id = ?`, values);
      }

      if (statusChanged) {
        const defaultNote = `Moved from ${params.previousStatus} to ${effectiveStatus}`;
        await conn.execute(
          `INSERT INTO application_events (application_id, actor_user_id, from_status, to_status, note)
           VALUES (?, ?, ?, ?, ?)`,
          [
            params.id,
            params.actorUserId,
            params.previousStatus,
            effectiveStatus,
            params.eventNote ?? defaultNote,
          ],
        );
      }
    });

    return this.findById(params.id);
  },

  async deleteById(id: number): Promise<{ deleted: boolean; resumeStorageKey: string | null }> {
    const [rows] = await pool.execute<StorageKeyRow[]>(
      'SELECT resume_storage_key FROM applications WHERE id = ? LIMIT 1',
      [id],
    );
    const resumeStorageKey = rows[0]?.resume_storage_key ?? null;

    const [result] = await pool.execute<ResultSetHeader>('DELETE FROM applications WHERE id = ?', [
      id,
    ]);
    return {
      deleted: result.affectedRows > 0,
      resumeStorageKey,
    };
  },
};
