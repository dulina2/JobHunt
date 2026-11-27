import { describe, expect, it } from 'vitest';
import { isSafeHttpUrl, sanitizeRichText, slugify } from '../src/utils/sanitize.js';
import { createCompanySchema } from '../src/validators/company.validator.js';
import { createJobSchema, updateJobSchema } from '../src/validators/job.validator.js';

describe('Sanitization & URL Safety Utilities', () => {
  it('strips script tags and unsafe event handlers while keeping safe formatting', () => {
    const dirty =
      '<p>Hello <strong>Team</strong></p><script>alert(1)</script><a href="javascript:alert(2)" onclick="steal()">Click</a>';
    const clean = sanitizeRichText(dirty);

    expect(clean).toContain('<p>Hello <strong>Team</strong></p>');
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('onclick');
  });

  it('validates http/https URLs and rejects javascript/data schemes', () => {
    expect(isSafeHttpUrl('https://lankafintech.lk')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:3000/logo.png')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(slugify('Senior Vue.js & Node Developer!')).toBe('senior-vue-js-node-developer');
  });
});

describe('Company & Job Zod Validators', () => {
  it('rejects javascript: URLs and unknown fields on company creation', () => {
    const badUrl = createCompanySchema.safeParse({
      name: 'Unsafe Co',
      websiteUrl: 'javascript:alert(1)',
    });
    expect(badUrl.success).toBe(false);

    const extraField = createCompanySchema.safeParse({
      name: 'Valid Co',
      isVerified: true,
    });
    expect(extraField.success).toBe(false);
  });

  it('validates job coordinates, salary range, and rejects empty updates', () => {
    const invalidSalary = createJobSchema.safeParse({
      companyId: 1,
      title: 'Backend Engineer',
      description: 'Build secure APIs with Node.js and MySQL 8.',
      jobType: 'full_time',
      experienceLevel: 'mid',
      salaryMin: 500000,
      salaryMax: 300000,
      locationAddress: 'Colombo 03',
      city: 'Colombo',
      skills: ['Node.js', 'MySQL'],
    });
    expect(invalidSalary.success).toBe(false);

    const invalidCoords = createJobSchema.safeParse({
      companyId: 1,
      title: 'Backend Engineer',
      description: 'Build secure APIs with Node.js and MySQL 8.',
      jobType: 'full_time',
      experienceLevel: 'mid',
      locationAddress: 'Colombo 03',
      city: 'Colombo',
      latitude: 120,
      longitude: 79.85,
      skills: ['Node.js'],
    });
    expect(invalidCoords.success).toBe(false);

    const emptyUpdate = updateJobSchema.safeParse({});
    expect(emptyUpdate.success).toBe(false);
  });
});
