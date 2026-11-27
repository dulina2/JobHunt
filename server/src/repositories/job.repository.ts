import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { isDbAvailable, isDbConnectionError, markDbUnavailable, pool, withTransaction } from '../db/pool.js';
import { inMemoryStore } from '../db/inMemoryStore.js';
import type {
  ExperienceLevel,
  FacetBucket,
  Job,
  JobMapPin,
  JobSearchItem,
  JobSearchResult,
  JobStatus,
  JobSuggestion,
  JobType,
  PaginatedResult,
  SearchFacets,
  Skill,
  WorkMode,
} from '../types/jobs.js';
import type { JobMapPinsQuery, JobSearchQuery } from '../validators/job.validator.js';
import { slugify } from '../utils/sanitize.js';

interface JobRow extends RowDataPacket {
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

interface JobSkillRow extends RowDataPacket {
  job_id: number;
  id: number;
  name: string;
  slug: string;
}

interface SkillRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapJobRow(row: JobRow, skills: Skill[]): Job {
  return {
    id: Number(row.id),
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
    skills,
  };
}

async function fetchSkillsMap(jobIds: number[]): Promise<Map<number, Skill[]>> {
  const skillsByJob = new Map<number, Skill[]>();
  if (jobIds.length === 0) {
    return skillsByJob;
  }

  const placeholders = jobIds.map(() => '?').join(', ');
  const [rows] = await pool.execute<JobSkillRow[]>(
    `SELECT js.job_id, s.id, s.name, s.slug
     FROM job_skills js
     INNER JOIN skills s ON s.id = js.skill_id
     WHERE js.job_id IN (${placeholders})
     ORDER BY s.name ASC`,
    jobIds,
  );

  for (const row of rows) {
    const jobId = Number(row.job_id);
    const list = skillsByJob.get(jobId) ?? [];
    list.push({ id: Number(row.id), name: row.name, slug: row.slug });
    skillsByJob.set(jobId, list);
  }

  return skillsByJob;
}

async function syncJobSkills(
  conn: PoolConnection,
  jobId: number,
  skillNames: string[],
): Promise<void> {
  await conn.execute('DELETE FROM job_skills WHERE job_id = ?', [jobId]);

  const seenSlugs = new Set<string>();
  for (const rawName of skillNames) {
    const cleanName = rawName.trim();
    const skillSlug = slugify(cleanName);
    if (!skillSlug || seenSlugs.has(skillSlug)) {
      continue;
    }
    seenSlugs.add(skillSlug);

    await conn.execute(
      `INSERT INTO skills (name, slug)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      [cleanName, skillSlug],
    );

    const [skillRows] = await conn.execute<SkillRow[]>(
      'SELECT id FROM skills WHERE slug = ? LIMIT 1',
      [skillSlug],
    );

    if (skillRows.length > 0) {
      await conn.execute('INSERT IGNORE INTO job_skills (job_id, skill_id) VALUES (?, ?)', [
        jobId,
        skillRows[0].id,
      ]);
    }
  }
}

const JOB_SELECT_BASE = `
  SELECT j.id, j.company_id, j.posted_by_user_id, j.title, j.slug, j.description,
         j.job_type, j.work_mode, j.experience_level, j.salary_min, j.salary_max,
         j.salary_currency, j.location_address, j.city, j.country, j.latitude, j.longitude,
         j.status, j.posted_at, j.expires_at, j.created_at, j.updated_at,
         c.name AS company_name, c.slug AS company_slug, c.logo_url AS company_logo_url,
         c.is_verified AS company_is_verified
  FROM jobs j
  INNER JOIN companies c ON c.id = j.company_id
`;

export const jobRepository = {
  async listPublicJobs(params: {
    page: number;
    limit: number;
    companyId?: number;
  }): Promise<PaginatedResult<Job>> {
    const safeLimit = Math.max(1, Math.min(50, Math.trunc(params.limit)));
    const safePage = Math.max(1, Math.trunc(params.page));
    const offset = (safePage - 1) * safeLimit;

    const whereClauses = [`j.status = 'open'`];
    const queryParams: Array<string | number | boolean | Date | null> = [];

    if (params.companyId !== undefined) {
      whereClauses.push('j.company_id = ?');
      queryParams.push(params.companyId);
    }

    const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

    const [countRows] = await pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM jobs j ${whereSql}`,
      queryParams,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await pool.query<JobRow[]>(
      `${JOB_SELECT_BASE}
       ${whereSql}
       ORDER BY j.posted_at DESC, j.id DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, safeLimit, offset],
    );

    const skillsMap = await fetchSkillsMap(rows.map((r) => Number(r.id)));
    const items = rows.map((row) => mapJobRow(row, skillsMap.get(Number(row.id)) ?? []));

    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  },

  async listByEmployerUser(
    userId: number,
    page: number,
    limit: number,
  ): Promise<PaginatedResult<Job>> {
    const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit)));
    const safePage = Math.max(1, Math.trunc(page));
    const offset = (safePage - 1) * safeLimit;

    const [countRows] = await pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM jobs j
       INNER JOIN companies c ON c.id = j.company_id
       WHERE c.owner_user_id = ? AND j.status != 'removed'`,
      [userId],
    );
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await pool.query<JobRow[]>(
      `${JOB_SELECT_BASE}
       WHERE c.owner_user_id = ? AND j.status != 'removed'
       ORDER BY j.posted_at DESC, j.id DESC
       LIMIT ? OFFSET ?`,
      [userId, safeLimit, offset],
    );

    const skillsMap = await fetchSkillsMap(rows.map((r) => Number(r.id)));
    const items = rows.map((row) => mapJobRow(row, skillsMap.get(Number(row.id)) ?? []));

    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  },

  async findById(id: number): Promise<Job | null> {
    const [rows] = await pool.execute<JobRow[]>(`${JOB_SELECT_BASE} WHERE j.id = ? LIMIT 1`, [id]);
    if (rows.length === 0) {
      return null;
    }
    const skillsMap = await fetchSkillsMap([Number(rows[0].id)]);
    return mapJobRow(rows[0], skillsMap.get(Number(rows[0].id)) ?? []);
  },

  async create(params: {
    companyId: number;
    postedByUserId: number;
    title: string;
    slug: string;
    description: string;
    jobType: JobType;
    workMode: WorkMode;
    experienceLevel: ExperienceLevel;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryCurrency: string;
    locationAddress: string;
    city: string;
    country: string;
    latitude: number | null;
    longitude: number | null;
    status: 'open' | 'closed';
    expiresAt: Date | null;
    skills: string[];
  }): Promise<Job> {
    const jobId = await withTransaction(async (conn) => {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO jobs (
           company_id, posted_by_user_id, title, slug, description,
           job_type, work_mode, experience_level,
           salary_min, salary_max, salary_currency,
           location_address, city, country, latitude, longitude,
           status, expires_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          params.companyId,
          params.postedByUserId,
          params.title,
          params.slug,
          params.description,
          params.jobType,
          params.workMode,
          params.experienceLevel,
          params.salaryMin,
          params.salaryMax,
          params.salaryCurrency,
          params.locationAddress,
          params.city,
          params.country,
          params.latitude,
          params.longitude,
          params.status,
          params.expiresAt,
        ],
      );

      const createdId = Number(result.insertId);
      await syncJobSkills(conn, createdId, params.skills);
      return createdId;
    });

    const created = await this.findById(jobId);
    if (!created) {
      throw new Error('Failed to load newly created job');
    }
    return created;
  },

  async update(
    id: number,
    fields: Partial<{
      title: string;
      description: string;
      jobType: JobType;
      workMode: WorkMode;
      experienceLevel: ExperienceLevel;
      salaryMin: number | null;
      salaryMax: number | null;
      salaryCurrency: string;
      locationAddress: string;
      city: string;
      country: string;
      latitude: number | null;
      longitude: number | null;
      status: 'open' | 'closed';
      expiresAt: Date | null;
    }>,
    skills?: string[],
  ): Promise<Job | null> {
    const columnMap: Record<string, string> = {
      title: 'title',
      description: 'description',
      jobType: 'job_type',
      workMode: 'work_mode',
      experienceLevel: 'experience_level',
      salaryMin: 'salary_min',
      salaryMax: 'salary_max',
      salaryCurrency: 'salary_currency',
      locationAddress: 'location_address',
      city: 'city',
      country: 'country',
      latitude: 'latitude',
      longitude: 'longitude',
      status: 'status',
      expiresAt: 'expires_at',
    };

    await withTransaction(async (conn) => {
      const sets: string[] = [];
      const values: Array<string | number | boolean | Date | null> = [];

      for (const [key, value] of Object.entries(fields)) {
        const col = columnMap[key];
        if (col && value !== undefined) {
          sets.push(`${col} = ?`);
          values.push(value);
        }
      }

      if (sets.length > 0) {
        values.push(id);
        await conn.execute(`UPDATE jobs SET ${sets.join(', ')} WHERE id = ?`, values);
      }

      if (skills !== undefined) {
        await syncJobSkills(conn, id, skills);
      }
    });

    return this.findById(id);
  },

  async deleteById(id: number): Promise<boolean> {
    const [result] = await pool.execute<ResultSetHeader>('DELETE FROM jobs WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },

  async listSkills(): Promise<Skill[]> {
    const [rows] = await pool.execute<SkillRow[]>(
      'SELECT id, name, slug FROM skills ORDER BY name ASC',
    );
    return rows.map((r) => ({ id: Number(r.id), name: r.name, slug: r.slug }));
  },

  async searchJobs(query: JobSearchQuery): Promise<JobSearchResult> {
    const safeLimit = Math.max(1, Math.min(50, Math.trunc(query.limit)));
    const safePage = Math.max(1, Math.trunc(query.page));
    const offset = (safePage - 1) * safeLimit;

    type SqlParam = string | number | boolean | Date | null;
    const escapeLike = (str: string): string => str.replace(/[\\%_]/g, '\\$&');

    const whereClauses: string[] = [`j.status = 'open'`];
    const whereParams: SqlParam[] = [];

    const hasKeyword = Boolean(query.q && query.q.trim().length > 0);
    const keyword = query.q?.trim() ?? '';
    const likeKeyword = `%${escapeLike(keyword.toLowerCase())}%`;

    if (hasKeyword) {
      whereClauses.push(`(
        MATCH(j.title, j.description) AGAINST (? IN NATURAL LANGUAGE MODE)
        OR LOWER(j.title) LIKE ? ESCAPE '\\\\'
        OR LOWER(c.name) LIKE ? ESCAPE '\\\\'
        OR EXISTS (
          SELECT 1 FROM job_skills js_q
          INNER JOIN skills s_q ON s_q.id = js_q.skill_id
          WHERE js_q.job_id = j.id AND LOWER(s_q.name) LIKE ? ESCAPE '\\\\'
        )
      )`);
      whereParams.push(keyword, likeKeyword, likeKeyword, likeKeyword);
    }

    const hasGeo = query.lat !== undefined && query.lng !== undefined;
    const haversineExpr = `(6371 * ACOS(LEAST(1, GREATEST(-1,
      COS(RADIANS(?)) * COS(RADIANS(j.latitude)) * COS(RADIANS(j.longitude) - RADIANS(?))
      + SIN(RADIANS(?)) * SIN(RADIANS(j.latitude))
    ))))`;

    if (hasGeo) {
      whereClauses.push(
        `j.latitude IS NOT NULL AND j.longitude IS NOT NULL AND ${haversineExpr} <= ?`,
      );
      whereParams.push(query.lat!, query.lng!, query.lat!, query.radiusKm);
    } else if (query.city && query.city.trim().length > 0) {
      const likeCity = `%${escapeLike(query.city.trim().toLowerCase())}%`;
      whereClauses.push(
        `(LOWER(j.city) LIKE ? ESCAPE '\\\\' OR LOWER(j.location_address) LIKE ? ESCAPE '\\\\')`,
      );
      whereParams.push(likeCity, likeCity);
    }

    if (query.companyId !== undefined) {
      whereClauses.push('j.company_id = ?');
      whereParams.push(query.companyId);
    }

    if (query.jobType && query.jobType.length > 0) {
      whereClauses.push(`j.job_type IN (${query.jobType.map(() => '?').join(', ')})`);
      whereParams.push(...query.jobType);
    }

    if (query.workMode && query.workMode.length > 0) {
      whereClauses.push(`j.work_mode IN (${query.workMode.map(() => '?').join(', ')})`);
      whereParams.push(...query.workMode);
    }

    if (query.experienceLevel && query.experienceLevel.length > 0) {
      whereClauses.push(
        `j.experience_level IN (${query.experienceLevel.map(() => '?').join(', ')})`,
      );
      whereParams.push(...query.experienceLevel);
    }

    if (query.salaryMin !== undefined) {
      whereClauses.push('(j.salary_max IS NULL OR j.salary_max >= ?)');
      whereParams.push(query.salaryMin);
    }

    if (query.salaryMax !== undefined) {
      whereClauses.push('(j.salary_min IS NULL OR j.salary_min <= ?)');
      whereParams.push(query.salaryMax);
    }

    if (query.postedWithin === '24h') {
      whereClauses.push('j.posted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)');
    } else if (query.postedWithin === '7d') {
      whereClauses.push('j.posted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)');
    } else if (query.postedWithin === '30d') {
      whereClauses.push('j.posted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY)');
    }

    if (query.skills && query.skills.length > 0) {
      const skillPlaceholders = query.skills.map(() => '?').join(', ');
      whereClauses.push(`EXISTS (
        SELECT 1 FROM job_skills js_f
        INNER JOIN skills s_f ON s_f.id = js_f.skill_id
        WHERE js_f.job_id = j.id AND s_f.slug IN (${skillPlaceholders})
      )`);
      whereParams.push(...query.skills);
    }

    const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

    const [countRows] = await pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM jobs j
       INNER JOIN companies c ON c.id = j.company_id
       ${whereSql}`,
      whereParams,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const selectDistanceSql = hasGeo ? `${haversineExpr} AS distance_km` : 'NULL AS distance_km';
    const distanceParams: SqlParam[] = hasGeo ? [query.lat!, query.lng!, query.lat!] : [];

    const selectRelevanceSql = hasKeyword
      ? `(MATCH(j.title, j.description) AGAINST (? IN NATURAL LANGUAGE MODE) * 2
          + CASE WHEN LOWER(j.title) LIKE ? ESCAPE '\\\\' THEN 3 ELSE 0 END) AS relevance_score`
      : '0 AS relevance_score';
    const relevanceParams: SqlParam[] = hasKeyword ? [keyword, likeKeyword] : [];

    let orderBySql = 'ORDER BY j.posted_at DESC, j.id DESC';
    if (query.sort === 'salary_desc') {
      orderBySql =
        'ORDER BY COALESCE(j.salary_max, j.salary_min, 0) DESC, j.posted_at DESC, j.id DESC';
    } else if (query.sort === 'relevance' && hasKeyword) {
      orderBySql = 'ORDER BY relevance_score DESC, j.posted_at DESC, j.id DESC';
    } else if (hasGeo && query.sort === 'relevance') {
      orderBySql = 'ORDER BY distance_km ASC, j.posted_at DESC, j.id DESC';
    }

    interface SearchJobRow extends JobRow {
      distance_km: number | string | null;
    }

    const [rows] = await pool.query<SearchJobRow[]>(
      `SELECT j.id, j.company_id, j.posted_by_user_id, j.title, j.slug, j.description,
              j.job_type, j.work_mode, j.experience_level, j.salary_min, j.salary_max,
              j.salary_currency, j.location_address, j.city, j.country, j.latitude, j.longitude,
              j.status, j.posted_at, j.expires_at, j.created_at, j.updated_at,
              c.name AS company_name, c.slug AS company_slug, c.logo_url AS company_logo_url,
              c.is_verified AS company_is_verified,
              ${selectDistanceSql},
              ${selectRelevanceSql}
       FROM jobs j
       INNER JOIN companies c ON c.id = j.company_id
       ${whereSql}
       ${orderBySql}
       LIMIT ? OFFSET ?`,
      [...distanceParams, ...relevanceParams, ...whereParams, safeLimit, offset],
    );

    const skillsMap = await fetchSkillsMap(rows.map((r) => Number(r.id)));
    const items: JobSearchItem[] = rows.map((row) => ({
      ...mapJobRow(row, skillsMap.get(Number(row.id)) ?? []),
      distanceKm: row.distance_km !== null ? Number(Number(row.distance_km).toFixed(1)) : null,
    }));

    interface FacetRow extends RowDataPacket {
      value: string;
      label?: string;
      count: number;
    }

    const [jobTypeRows, workModeRows, expRows, skillFacetRows] = await Promise.all([
      pool.execute<FacetRow[]>(
        `SELECT j.job_type AS value, COUNT(*) AS count
         FROM jobs j INNER JOIN companies c ON c.id = j.company_id
         ${whereSql}
         GROUP BY j.job_type ORDER BY count DESC`,
        whereParams,
      ),
      pool.execute<FacetRow[]>(
        `SELECT j.work_mode AS value, COUNT(*) AS count
         FROM jobs j INNER JOIN companies c ON c.id = j.company_id
         ${whereSql}
         GROUP BY j.work_mode ORDER BY count DESC`,
        whereParams,
      ),
      pool.execute<FacetRow[]>(
        `SELECT j.experience_level AS value, COUNT(*) AS count
         FROM jobs j INNER JOIN companies c ON c.id = j.company_id
         ${whereSql}
         GROUP BY j.experience_level ORDER BY count DESC`,
        whereParams,
      ),
      pool.execute<FacetRow[]>(
        `SELECT s.slug AS value, s.name AS label, COUNT(DISTINCT j.id) AS count
         FROM jobs j
         INNER JOIN companies c ON c.id = j.company_id
         INNER JOIN job_skills js ON js.job_id = j.id
         INNER JOIN skills s ON s.id = js.skill_id
         ${whereSql}
         GROUP BY s.id, s.slug, s.name
         ORDER BY count DESC, s.name ASC
         LIMIT 12`,
        whereParams,
      ),
    ]);

    const mapBuckets = (facetRows: FacetRow[]): FacetBucket[] =>
      facetRows.map((r) => ({
        value: r.value,
        ...(r.label ? { label: r.label } : {}),
        count: Number(r.count),
      }));

    const facets: SearchFacets = {
      jobTypes: mapBuckets(jobTypeRows[0]),
      workModes: mapBuckets(workModeRows[0]),
      experienceLevels: mapBuckets(expRows[0]),
      skills: mapBuckets(skillFacetRows[0]),
    };

    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
      facets,
    };
  },

  async findSimilarJobs(jobId: number, limit = 4): Promise<Job[]> {
    const target = await this.findById(jobId);
    if (!target) {
      return [];
    }

    const safeLimit = Math.max(1, Math.min(10, Math.trunc(limit)));
    const skillIds = target.skills.map((s) => s.id);

    if (skillIds.length === 0) {
      const [rows] = await pool.query<JobRow[]>(
        `${JOB_SELECT_BASE}
         WHERE j.status = 'open' AND j.id != ? AND j.city = ?
         ORDER BY j.posted_at DESC
         LIMIT ?`,
        [jobId, target.city, safeLimit],
      );
      const skillsMap = await fetchSkillsMap(rows.map((r) => Number(r.id)));
      return rows.map((row) => mapJobRow(row, skillsMap.get(Number(row.id)) ?? []));
    }

    const skillPlaceholders = skillIds.map(() => '?').join(', ');
    const [rows] = await pool.query<JobRow[]>(
      `SELECT j.id, j.company_id, j.posted_by_user_id, j.title, j.slug, j.description,
              j.job_type, j.work_mode, j.experience_level, j.salary_min, j.salary_max,
              j.salary_currency, j.location_address, j.city, j.country, j.latitude, j.longitude,
              j.status, j.posted_at, j.expires_at, j.created_at, j.updated_at,
              c.name AS company_name, c.slug AS company_slug, c.logo_url AS company_logo_url,
              c.is_verified AS company_is_verified,
              COUNT(js.skill_id) AS shared_skills
       FROM jobs j
       INNER JOIN companies c ON c.id = j.company_id
       LEFT JOIN job_skills js ON js.job_id = j.id AND js.skill_id IN (${skillPlaceholders})
       WHERE j.status = 'open' AND j.id != ?
       GROUP BY j.id, c.name, c.slug, c.logo_url, c.is_verified
       ORDER BY shared_skills DESC, (j.city = ?) DESC, j.posted_at DESC
       LIMIT ?`,
      [...skillIds, jobId, target.city, safeLimit],
    );

    const skillsMap = await fetchSkillsMap(rows.map((r) => Number(r.id)));
    return rows.map((row) => mapJobRow(row, skillsMap.get(Number(row.id)) ?? []));
  },

  async listJobsForIndex(limit: number, offset: number): Promise<Job[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit)));
    const safeOffset = Math.max(0, Math.trunc(offset));

    const [rows] = await pool.query<JobRow[]>(
      `${JOB_SELECT_BASE}
       WHERE j.status != 'removed'
       ORDER BY j.id ASC
       LIMIT ? OFFSET ?`,
      [safeLimit, safeOffset],
    );

    const skillsMap = await fetchSkillsMap(rows.map((r) => Number(r.id)));
    return rows.map((row) => mapJobRow(row, skillsMap.get(Number(row.id)) ?? []));
  },

  async listIdsByCompany(companyId: number): Promise<number[]> {
    const [rows] = await pool.execute<Array<RowDataPacket & { id: number }>>(
      'SELECT id FROM jobs WHERE company_id = ?',
      [companyId],
    );
    return rows.map((r) => Number(r.id));
  },

  async suggestJobs(prefix: string, limit = 6): Promise<JobSuggestion[]> {
    const safeLimit = Math.max(1, Math.min(10, Math.trunc(limit)));
    const trimmed = prefix.trim().toLowerCase();
    if (!trimmed) {
      return [];
    }

    const escaped = trimmed.replace(/[\\%_]/g, '\\$&');
    const startsWithPattern = `${escaped}%`;
    const containsPattern = `%${escaped}%`;

    interface SuggestRow extends RowDataPacket {
      text: string;
    }

    const [titleRows, skillRows, companyRows] = await Promise.all([
      pool.query<SuggestRow[]>(
        `SELECT DISTINCT title AS text
         FROM jobs
         WHERE status = 'open' AND LOWER(title) LIKE ? ESCAPE '\\\\'
         ORDER BY (LOWER(title) LIKE ? ESCAPE '\\\\') DESC, posted_at DESC
         LIMIT ?`,
        [containsPattern, startsWithPattern, safeLimit],
      ),
      pool.query<SuggestRow[]>(
        `SELECT DISTINCT s.name AS text
         FROM skills s
         INNER JOIN job_skills js ON js.skill_id = s.id
         INNER JOIN jobs j ON j.id = js.job_id AND j.status = 'open'
         WHERE LOWER(s.name) LIKE ? ESCAPE '\\\\'
         ORDER BY (LOWER(s.name) LIKE ? ESCAPE '\\\\') DESC, s.name ASC
         LIMIT ?`,
        [containsPattern, startsWithPattern, safeLimit],
      ),
      pool.query<SuggestRow[]>(
        `SELECT DISTINCT c.name AS text
         FROM companies c
         INNER JOIN jobs j ON j.company_id = c.id AND j.status = 'open'
         WHERE LOWER(c.name) LIKE ? ESCAPE '\\\\'
         ORDER BY (LOWER(c.name) LIKE ? ESCAPE '\\\\') DESC, c.name ASC
         LIMIT ?`,
        [containsPattern, startsWithPattern, safeLimit],
      ),
    ]);

    const seen = new Set<string>();
    const results: JobSuggestion[] = [];
    const pushItem = (text: string, kind: JobSuggestion['kind']): void => {
      const key = text.trim().toLowerCase();
      if (!key || seen.has(key) || results.length >= safeLimit) return;
      seen.add(key);
      results.push({ text: text.trim(), kind });
    };

    for (const row of skillRows[0]) pushItem(row.text, 'skill');
    for (const row of titleRows[0]) pushItem(row.text, 'title');
    for (const row of companyRows[0]) pushItem(row.text, 'company');

    return results;
  },

  async searchMapPins(query: JobMapPinsQuery): Promise<JobMapPin[]> {
    type SqlParam = string | number | boolean | Date | null;
    const escapeLike = (str: string): string => str.replace(/[\\%_]/g, '\\$&');

    const whereClauses: string[] = [
      `j.status = 'open'`,
      `j.latitude IS NOT NULL`,
      `j.longitude IS NOT NULL`,
    ];
    const whereParams: SqlParam[] = [];

    const hasKeyword = Boolean(query.q && query.q.trim().length > 0);
    const keyword = query.q?.trim() ?? '';
    const likeKeyword = `%${escapeLike(keyword.toLowerCase())}%`;

    if (hasKeyword) {
      whereClauses.push(`(
        MATCH(j.title, j.description) AGAINST (? IN NATURAL LANGUAGE MODE)
        OR LOWER(j.title) LIKE ? ESCAPE '\\\\'
        OR LOWER(c.name) LIKE ? ESCAPE '\\\\'
        OR EXISTS (
          SELECT 1 FROM job_skills js_q
          INNER JOIN skills s_q ON s_q.id = js_q.skill_id
          WHERE js_q.job_id = j.id AND LOWER(s_q.name) LIKE ? ESCAPE '\\\\'
        )
      )`);
      whereParams.push(keyword, likeKeyword, likeKeyword, likeKeyword);
    }

    const hasGeo = query.lat !== undefined && query.lng !== undefined;
    const haversineExpr = `(6371 * ACOS(LEAST(1, GREATEST(-1,
      COS(RADIANS(?)) * COS(RADIANS(j.latitude)) * COS(RADIANS(j.longitude) - RADIANS(?))
      + SIN(RADIANS(?)) * SIN(RADIANS(j.latitude))
    ))))`;

    if (hasGeo) {
      whereClauses.push(`${haversineExpr} <= ?`);
      whereParams.push(query.lat!, query.lng!, query.lat!, query.radiusKm);
    } else if (query.city && query.city.trim().length > 0) {
      const likeCity = `%${escapeLike(query.city.trim().toLowerCase())}%`;
      whereClauses.push(
        `(LOWER(j.city) LIKE ? ESCAPE '\\\\' OR LOWER(j.location_address) LIKE ? ESCAPE '\\\\')`,
      );
      whereParams.push(likeCity, likeCity);
    }

    if (query.companyId !== undefined) {
      whereClauses.push('j.company_id = ?');
      whereParams.push(query.companyId);
    }

    if (query.jobType && query.jobType.length > 0) {
      whereClauses.push(`j.job_type IN (${query.jobType.map(() => '?').join(', ')})`);
      whereParams.push(...query.jobType);
    }

    if (query.workMode && query.workMode.length > 0) {
      whereClauses.push(`j.work_mode IN (${query.workMode.map(() => '?').join(', ')})`);
      whereParams.push(...query.workMode);
    }

    if (query.experienceLevel && query.experienceLevel.length > 0) {
      whereClauses.push(
        `j.experience_level IN (${query.experienceLevel.map(() => '?').join(', ')})`,
      );
      whereParams.push(...query.experienceLevel);
    }

    if (query.salaryMin !== undefined) {
      whereClauses.push('(j.salary_max IS NULL OR j.salary_max >= ?)');
      whereParams.push(query.salaryMin);
    }

    if (query.salaryMax !== undefined) {
      whereClauses.push('(j.salary_min IS NULL OR j.salary_min <= ?)');
      whereParams.push(query.salaryMax);
    }

    if (query.postedWithin === '24h') {
      whereClauses.push('j.posted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)');
    } else if (query.postedWithin === '7d') {
      whereClauses.push('j.posted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)');
    } else if (query.postedWithin === '30d') {
      whereClauses.push('j.posted_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY)');
    }

    if (query.skills && query.skills.length > 0) {
      const skillPlaceholders = query.skills.map(() => '?').join(', ');
      whereClauses.push(`EXISTS (
        SELECT 1 FROM job_skills js_f
        INNER JOIN skills s_f ON s_f.id = js_f.skill_id
        WHERE js_f.job_id = j.id AND s_f.slug IN (${skillPlaceholders})
      )`);
      whereParams.push(...query.skills);
    }

    const whereSql = `WHERE ${whereClauses.join(' AND ')}`;
    const selectDistanceSql = hasGeo ? `${haversineExpr} AS distance_km` : 'NULL AS distance_km';
    const distanceParams: SqlParam[] = hasGeo ? [query.lat!, query.lng!, query.lat!] : [];

    interface MapPinRow extends RowDataPacket {
      id: number;
      title: string;
      company_name: string;
      company_is_verified: number;
      job_type: JobType;
      work_mode: WorkMode;
      experience_level: ExperienceLevel;
      salary_min: number | null;
      salary_max: number | null;
      salary_currency: string;
      city: string;
      country: string;
      latitude: number | string;
      longitude: number | string;
      distance_km: number | string | null;
      posted_at: Date;
    }

    const [rows] = await pool.query<MapPinRow[]>(
      `SELECT j.id, j.title, c.name AS company_name, c.is_verified AS company_is_verified,
              j.job_type, j.work_mode, j.experience_level,
              j.salary_min, j.salary_max, j.salary_currency,
              j.city, j.country, j.latitude, j.longitude, j.posted_at,
              ${selectDistanceSql}
       FROM jobs j
       INNER JOIN companies c ON c.id = j.company_id
       ${whereSql}
       ORDER BY j.posted_at DESC, j.id DESC
       LIMIT 200`,
      [...distanceParams, ...whereParams],
    );

    const skillsMap = await fetchSkillsMap(rows.map((r) => Number(r.id)));
    return rows.map((row) => ({
      id: Number(row.id),
      title: row.title,
      companyName: row.company_name,
      isVerified: row.company_is_verified === 1,
      jobType: row.job_type,
      workMode: row.work_mode,
      experienceLevel: row.experience_level,
      salaryMin: row.salary_min !== null ? Number(row.salary_min) : null,
      salaryMax: row.salary_max !== null ? Number(row.salary_max) : null,
      salaryCurrency: row.salary_currency,
      city: row.city,
      country: row.country,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      distanceKm: row.distance_km !== null ? Number(Number(row.distance_km).toFixed(1)) : null,
      postedAt: new Date(row.posted_at).toISOString(),
      skills: (skillsMap.get(Number(row.id)) ?? []).slice(0, 4).map((s) => s.name),
    }));
  },
};
