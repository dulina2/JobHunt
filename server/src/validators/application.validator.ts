import { z } from 'zod';

export const applicationIdParamSchema = z
  .object({
    id: z.coerce.number().int().positive('Application ID must be a positive integer'),
  })
  .strict();

export const savedJobParamSchema = z
  .object({
    jobId: z.coerce.number().int().positive('Job ID must be a positive integer'),
  })
  .strict();

export const createApplicationSchema = z
  .object({
    jobId: z.coerce.number().int().positive('Valid jobId is required'),
    status: z.enum(['saved', 'applied']).default('applied'),
    coverLetter: z
      .string()
      .trim()
      .max(10000, 'Cover letter must be at most 10,000 characters')
      .optional(),
    seekerNotes: z.string().trim().max(5000, 'Notes must be at most 5,000 characters').optional(),
  })
  .strict();

export const updateApplicationSchema = z
  .object({
    status: z.enum(['saved', 'applied', 'interview', 'offer', 'rejected']).optional(),
    seekerNotes: z
      .string()
      .trim()
      .max(5000, 'Notes must be at most 5,000 characters')
      .nullable()
      .optional(),
    note: z.string().trim().max(500, 'Timeline note must be at most 500 characters').optional(),
  })
  .strict()
  .refine((data) => data.status !== undefined || data.seekerNotes !== undefined, {
    message: 'Provide a status change or updated notes',
  });

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
