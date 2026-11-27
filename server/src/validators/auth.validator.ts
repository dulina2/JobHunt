import { z } from 'zod';

const passwordComplexitySchema = z
  .string()
  .min(10, 'Password must be at least 10 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(255),
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(150, 'Full name must not exceed 150 characters'),
    password: passwordComplexitySchema,
    // Admin accounts cannot be self-registered via public signup
    role: z.enum(['seeker', 'employer']).default('seeker'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const localPart = data.email.split('@')[0];
    if (localPart && localPart.length >= 4 && data.password.toLowerCase().includes(localPart)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: 'Password must not contain your email username',
      });
    }
  });

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(255),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
