import type { ExperienceLevel, JobType, WorkMode } from '../types/job';

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
  freelance: 'Freelance',
};

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  entry: 'Entry level',
  mid: 'Mid level',
  senior: 'Senior',
  lead: 'Lead / Principal',
};

export const SRI_LANKA_CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  colombo: { lat: 6.927079, lng: 79.861244 },
  rajagiriya: { lat: 6.906112, lng: 79.892341 },
  malabe: { lat: 6.904182, lng: 79.954721 },
  dehiwala: { lat: 6.851245, lng: 79.865412 },
  kandy: { lat: 7.290572, lng: 80.633726 },
  galle: { lat: 6.0329, lng: 80.2168 },
  negombo: { lat: 7.208321, lng: 79.835814 },
  kurunegala: { lat: 7.481761, lng: 80.360882 },
  matara: { lat: 5.948512, lng: 80.535281 },
  jaffna: { lat: 9.664182, lng: 80.015742 },
};

export function formatJobType(type: JobType): string {
  return JOB_TYPE_LABELS[type] ?? type;
}

export function formatWorkMode(mode: WorkMode): string {
  return WORK_MODE_LABELS[mode] ?? mode;
}

export function formatExperienceLevel(level: ExperienceLevel): string {
  return EXPERIENCE_LABELS[level] ?? level;
}

export function formatSalaryRange(
  min: number | null,
  max: number | null,
  currency: string,
): string {
  if (min === null && max === null) {
    return 'Salary undisclosed';
  }
  const formatter = new Intl.NumberFormat('en-US');
  if (min !== null && max !== null) {
    return `${currency} ${formatter.format(min)} – ${formatter.format(max)}`;
  }
  if (min !== null) {
    return `From ${currency} ${formatter.format(min)}`;
  }
  return `Up to ${currency} ${formatter.format(max!)}`;
}

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getCompanyInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}
