import { z } from 'zod';
import { isSafeHttpUrl } from '../utils/sanitize.js';

const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(512)
  .refine((val) => isSafeHttpUrl(val), 'URL must use http:// or https://');

export const companyIdParamSchema = z
  .object({
    id: z.coerce.number().int().positive('Company ID must be a positive integer'),
  })
  .strict();

export const companyListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict();

const companyFieldsSchema = z.object({
  name: z.string().trim().min(2, 'Company name is required').max(180),
  description: z.string().trim().max(5000).nullable().optional(),
  industry: z.string().trim().min(2).max(100).nullable().optional(),
  websiteUrl: safeHttpUrlSchema.nullable().optional(),
  logoUrl: safeHttpUrlSchema.nullable().optional(),
  headquartersCity: z.string().trim().min(2).max(120).nullable().optional(),
  headquartersCountry: z.string().trim().min(2).max(100),
});

export const createCompanySchema = companyFieldsSchema
  .extend({
    headquartersCountry: z.string().trim().min(2).max(100).default('Sri Lanka'),
  })
  .strict();

export const updateCompanySchema = companyFieldsSchema
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the company',
  });

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type CompanyListQuery = z.infer<typeof companyListQuerySchema>;
