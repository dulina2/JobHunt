import { z } from 'zod';

export const jobIdParamSchema = z
  .object({
    id: z.coerce.number().int().positive('Job ID must be a positive integer'),
  })
  .strict();

export const jobListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    companyId: z.coerce.number().int().positive().optional(),
  })
  .strict();

const jobFieldsSchema = z.object({
  companyId: z.coerce.number().int().positive('Valid companyId is required'),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(20000),
  jobType: z.enum(['full_time', 'part_time', 'contract', 'internship', 'freelance']),
  workMode: z.enum(['onsite', 'hybrid', 'remote']),
  experienceLevel: z.enum(['entry', 'mid', 'senior', 'lead']),
  salaryMin: z.coerce.number().int().min(0).max(100000000).nullable().optional(),
  salaryMax: z.coerce.number().int().min(0).max(100000000).nullable().optional(),
  salaryCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code (e.g. LKR, USD)'),
  locationAddress: z.string().trim().min(2).max(255),
  city: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(100),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  status: z.enum(['open', 'closed']),
  expiresAt: z.string().datetime().nullable().optional(),
  skills: z
    .array(z.string().trim().min(1).max(80))
    .min(1, 'At least one skill is required')
    .max(20, 'Maximum 20 skills allowed'),
});

export const createJobSchema = jobFieldsSchema
  .extend({
    workMode: z.enum(['onsite', 'hybrid', 'remote']).default('onsite'),
    salaryCurrency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code (e.g. LKR, USD)')
      .default('LKR'),
    country: z.string().trim().min(2).max(100).default('Sri Lanka'),
    status: z.enum(['open', 'closed']).default('open'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.salaryMin !== undefined &&
      data.salaryMin !== null &&
      data.salaryMax !== undefined &&
      data.salaryMax !== null &&
      data.salaryMax < data.salaryMin
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salaryMax'],
        message: 'Maximum salary must be greater than or equal to minimum salary',
      });
    }
  });

export const updateJobSchema = jobFieldsSchema
  .omit({ companyId: true })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the job',
  })
  .superRefine((data, ctx) => {
    if (
      data.salaryMin !== undefined &&
      data.salaryMin !== null &&
      data.salaryMax !== undefined &&
      data.salaryMax !== null &&
      data.salaryMax < data.salaryMin
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salaryMax'],
        message: 'Maximum salary must be greater than or equal to minimum salary',
      });
    }
  });

function parseStringList(val: unknown): string[] | undefined {
  if (val === undefined || val === null || val === '') {
    return undefined;
  }
  const raw = Array.isArray(val) ? val : String(val).split(',');
  const cleaned = raw
    .flatMap((item) => String(item).split(','))
    .map((item) => item.trim())
    .filter(Boolean);
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : undefined;
}

export const jobSearchQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    city: z.string().trim().max(120).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(1).max(500).default(25),
    jobType: z.preprocess(
      parseStringList,
      z.array(z.enum(['full_time', 'part_time', 'contract', 'internship', 'freelance'])).optional(),
    ),
    workMode: z.preprocess(
      parseStringList,
      z.array(z.enum(['onsite', 'hybrid', 'remote'])).optional(),
    ),
    experienceLevel: z.preprocess(
      parseStringList,
      z.array(z.enum(['entry', 'mid', 'senior', 'lead'])).optional(),
    ),
    skills: z.preprocess(
      (val) => parseStringList(val)?.map((s) => s.toLowerCase()),
      z.array(z.string().min(1).max(90)).max(20).optional(),
    ),
    salaryMin: z.coerce.number().int().min(0).max(100000000).optional(),
    salaryMax: z.coerce.number().int().min(0).max(100000000).optional(),
    postedWithin: z.enum(['24h', '7d', '30d']).optional(),
    companyId: z.coerce.number().int().positive().optional(),
    sort: z.enum(['relevance', 'newest', 'salary_desc']).default('newest'),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasLat = data.lat !== undefined;
    const hasLng = data.lng !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasLat ? 'lng' : 'lat'],
        message: 'Both lat and lng are required for radius search',
      });
    }
    if (
      data.salaryMin !== undefined &&
      data.salaryMax !== undefined &&
      data.salaryMax < data.salaryMin
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salaryMax'],
        message: 'Maximum salary must be greater than or equal to minimum salary',
      });
    }
  });

export const jobSuggestQuerySchema = z
  .object({
    q: z.string().trim().min(1, 'Search prefix is required').max(80),
    limit: z.coerce.number().int().min(1).max(10).default(6),
  })
  .strict();

export const jobMapPinsQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    city: z.string().trim().max(120).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(1).max(500).default(25),
    jobType: z.preprocess(
      parseStringList,
      z.array(z.enum(['full_time', 'part_time', 'contract', 'internship', 'freelance'])).optional(),
    ),
    workMode: z.preprocess(
      parseStringList,
      z.array(z.enum(['onsite', 'hybrid', 'remote'])).optional(),
    ),
    experienceLevel: z.preprocess(
      parseStringList,
      z.array(z.enum(['entry', 'mid', 'senior', 'lead'])).optional(),
    ),
    skills: z.preprocess(
      (val) => parseStringList(val)?.map((s) => s.toLowerCase()),
      z.array(z.string().min(1).max(90)).max(20).optional(),
    ),
    salaryMin: z.coerce.number().int().min(0).max(100000000).optional(),
    salaryMax: z.coerce.number().int().min(0).max(100000000).optional(),
    postedWithin: z.enum(['24h', '7d', '30d']).optional(),
    companyId: z.coerce.number().int().positive().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasLat = data.lat !== undefined;
    const hasLng = data.lng !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasLat ? 'lng' : 'lat'],
        message: 'Both lat and lng are required for radius search',
      });
    }
    if (
      data.salaryMin !== undefined &&
      data.salaryMax !== undefined &&
      data.salaryMax < data.salaryMin
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salaryMax'],
        message: 'Maximum salary must be greater than or equal to minimum salary',
      });
    }
  });

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type JobListQuery = z.infer<typeof jobListQuerySchema>;
export type JobSearchQuery = z.infer<typeof jobSearchQuerySchema>;
export type JobSuggestQuery = z.infer<typeof jobSuggestQuerySchema>;
export type JobMapPinsQuery = z.infer<typeof jobMapPinsQuerySchema>;
