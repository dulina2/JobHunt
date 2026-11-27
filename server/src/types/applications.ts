import type { ExperienceLevel, Job, JobCompanySummary, JobType, WorkMode } from './jobs.js';

export type ApplicationStatus = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

export interface ApplicationEvent {
  id: number;
  applicationId: number;
  actorUserId: number | null;
  actorName: string | null;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  note: string | null;
  createdAt: string;
}

export interface ApplicationJobSummary {
  id: number;
  companyId: number;
  title: string;
  slug: string;
  jobType: JobType;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  city: string;
  country: string;
  status: 'open' | 'closed' | 'removed';
  postedAt: string;
  company: JobCompanySummary;
}

export interface ApplicationItem {
  id: number;
  jobId: number;
  userId: number;
  status: ApplicationStatus;
  coverLetter: string | null;
  hasResume: boolean;
  resumeOriginalName: string | null;
  resumeMimeType: string | null;
  resumeSizeBytes: number | null;
  seekerNotes: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
  job: ApplicationJobSummary;
  events: ApplicationEvent[];
}

export interface ApplicationResumeDownload {
  applicationId: number;
  userId: number;
  companyOwnerUserId: number;
  storageKey: string;
  originalName: string;
  mimeType: string;
}

export interface SavedJobItem {
  jobId: number;
  savedAt: string;
  job: Job;
}
