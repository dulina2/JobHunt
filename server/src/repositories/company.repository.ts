import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool.js';
import type { Company, PaginatedResult } from '../types/jobs.js';

interface CompanyRow extends RowDataPacket {
  id: number;
  owner_user_id: number;
  name: string;
  slug: string;
  description: string | null;
  industry: string | null;
  website_url: string | null;
  logo_url: string | null;
  headquarters_city: string | null;
  headquarters_country: string;
  is_verified: number;
  created_at: Date;
  updated_at: Date;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapCompanyRow(row: CompanyRow): Company {
  return {
    id: Number(row.id),
    ownerUserId: Number(row.owner_user_id),
    name: row.name,
    slug: row.slug,
    description: row.description,
    industry: row.industry,
    websiteUrl: row.website_url,
    logoUrl: row.logo_url,
    headquartersCity: row.headquarters_city,
    headquartersCountry: row.headquarters_country,
    isVerified: row.is_verified === 1,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export const companyRepository = {
  async listCompanies(page: number, limit: number): Promise<PaginatedResult<Company>> {
    const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit)));
    const safePage = Math.max(1, Math.trunc(page));
    const offset = (safePage - 1) * safeLimit;

    const [countRows] = await pool.execute<CountRow[]>('SELECT COUNT(*) AS total FROM companies');
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await pool.query<CompanyRow[]>(
      `SELECT id, owner_user_id, name, slug, description, industry, website_url, logo_url,
              headquarters_city, headquarters_country, is_verified, created_at, updated_at
       FROM companies
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
      [safeLimit, offset],
    );

    return {
      items: rows.map(mapCompanyRow),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  },

  async listByOwner(ownerUserId: number): Promise<Company[]> {
    const [rows] = await pool.execute<CompanyRow[]>(
      `SELECT id, owner_user_id, name, slug, description, industry, website_url, logo_url,
              headquarters_city, headquarters_country, is_verified, created_at, updated_at
       FROM companies
       WHERE owner_user_id = ?
       ORDER BY created_at DESC`,
      [ownerUserId],
    );
    return rows.map(mapCompanyRow);
  },

  async findById(id: number): Promise<Company | null> {
    const [rows] = await pool.execute<CompanyRow[]>(
      `SELECT id, owner_user_id, name, slug, description, industry, website_url, logo_url,
              headquarters_city, headquarters_country, is_verified, created_at, updated_at
       FROM companies
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    return rows.length > 0 ? mapCompanyRow(rows[0]) : null;
  },

  async create(params: {
    ownerUserId: number;
    name: string;
    slug: string;
    description: string | null;
    industry: string | null;
    websiteUrl: string | null;
    logoUrl: string | null;
    headquartersCity: string | null;
    headquartersCountry: string;
  }): Promise<Company> {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO companies (
         owner_user_id, name, slug, description, industry,
         website_url, logo_url, headquarters_city, headquarters_country
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.ownerUserId,
        params.name,
        params.slug,
        params.description,
        params.industry,
        params.websiteUrl,
        params.logoUrl,
        params.headquartersCity,
        params.headquartersCountry,
      ],
    );
    const created = await this.findById(Number(result.insertId));
    if (!created) {
      throw new Error('Failed to fetch newly created company');
    }
    return created;
  },

  async update(
    id: number,
    fields: Partial<{
      name: string;
      slug: string;
      description: string | null;
      industry: string | null;
      websiteUrl: string | null;
      logoUrl: string | null;
      headquartersCity: string | null;
      headquartersCountry: string;
    }>,
  ): Promise<Company | null> {
    const columnMap: Record<string, string> = {
      name: 'name',
      slug: 'slug',
      description: 'description',
      industry: 'industry',
      websiteUrl: 'website_url',
      logoUrl: 'logo_url',
      headquartersCity: 'headquarters_city',
      headquartersCountry: 'headquarters_country',
    };

    const sets: string[] = [];
    const values: Array<string | number | boolean | Date | null> = [];

    for (const [key, value] of Object.entries(fields)) {
      const col = columnMap[key];
      if (col && value !== undefined) {
        sets.push(`${col} = ?`);
        values.push(value);
      }
    }

    if (sets.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    await pool.execute(`UPDATE companies SET ${sets.join(', ')} WHERE id = ?`, values);
    return this.findById(id);
  },

  async deleteById(id: number): Promise<boolean> {
    const [result] = await pool.execute<ResultSetHeader>('DELETE FROM companies WHERE id = ?', [
      id,
    ]);
    return result.affectedRows > 0;
  },
};
