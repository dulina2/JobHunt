export type JobType = 'full_time' | 'part_time' | 'contract' | 'internship' | 'freelance';
export type WorkMode = 'onsite' | 'hybrid' | 'remote';
export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'lead';
export type PostedWithin = '24h' | '7d' | '30d';
export type SortOption = 'newest' | 'relevance' | 'salary_desc';

export interface Skill {
  id: number;
  name: string;
  slug: string;
}

export interface JobCompanySummary {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
  isVerified: boolean;
}

export interface Job {
  id: number;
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
  status: 'open' | 'closed' | 'removed';
  postedAt: string;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  company: JobCompanySummary;
  skills: Skill[];
}

export interface JobSearchItem extends Job {
  distanceKm: number | null;
}

export interface FacetBucket {
  value: string;
  label?: string;
  count: number;
}

export interface SearchFacets {
  jobTypes: FacetBucket[];
  workModes: FacetBucket[];
  experienceLevels: FacetBucket[];
  skills: FacetBucket[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface JobSearchResult {
  items: JobSearchItem[];
  pagination: PaginationMeta;
  facets: SearchFacets;
}

export interface JobSearchFilters {
  q: string;
  city: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  jobType: JobType[];
  workMode: WorkMode[];
  experienceLevel: ExperienceLevel[];
  skills: string[];
  salaryMin: number | null;
  postedWithin: PostedWithin | '';
  companyId: number | null;
  sort: SortOption;
  page: number;
  limit: number;
}

export interface ActiveFilterChip {
  id: string;
  label: string;
  kind:
    | 'q'
    | 'city'
    | 'area'
    | 'jobType'
    | 'workMode'
    | 'experienceLevel'
    | 'skill'
    | 'salaryMin'
    | 'postedWithin'
    | 'companyId';
  value?: string;
}

export interface JobSuggestion {
  text: string;
  kind: 'title' | 'skill' | 'company';
}

export interface JobMapPin {
  id: number;
  title: string;
  companyName: string;
  isVerified: boolean;
  jobType: JobType;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
  postedAt: string;
  skills: string[];
}
