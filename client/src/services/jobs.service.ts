import type {
  Job,
  JobMapPin,
  JobSearchFilters,
  JobSearchResult,
  JobSuggestion,
  Skill,
} from '../types/job';
import { SRI_LANKA_CITY_COORDS } from '../utils/formatters';
import { apiClient } from './api';

function buildBaseFilterParams(filters: JobSearchFilters): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  if (filters.q.trim()) {
    params.q = filters.q.trim();
  }

  if (filters.lat !== null && filters.lng !== null) {
    params.lat = filters.lat;
    params.lng = filters.lng;
    params.radiusKm = filters.radiusKm > 0 ? filters.radiusKm : 25;
  } else {
    const cityTrimmed = filters.city.trim();
    if (cityTrimmed) {
      const hub = SRI_LANKA_CITY_COORDS[cityTrimmed.toLowerCase()];
      if (hub && filters.radiusKm > 0) {
        params.lat = hub.lat;
        params.lng = hub.lng;
        params.radiusKm = filters.radiusKm;
      } else {
        params.city = cityTrimmed;
      }
    }
  }

  if (filters.jobType.length > 0) {
    params.jobType = filters.jobType.join(',');
  }
  if (filters.workMode.length > 0) {
    params.workMode = filters.workMode.join(',');
  }
  if (filters.experienceLevel.length > 0) {
    params.experienceLevel = filters.experienceLevel.join(',');
  }
  if (filters.skills.length > 0) {
    params.skills = filters.skills.join(',');
  }
  if (filters.salaryMin !== null && filters.salaryMin > 0) {
    params.salaryMin = filters.salaryMin;
  }
  if (filters.postedWithin) {
    params.postedWithin = filters.postedWithin;
  }
  if (filters.companyId !== null) {
    params.companyId = filters.companyId;
  }

  return params;
}

export const jobsService = {
  async searchJobs(filters: JobSearchFilters): Promise<JobSearchResult> {
    const params: Record<string, string | number> = {
      ...buildBaseFilterParams(filters),
      page: filters.page,
      limit: filters.limit,
      sort: filters.sort,
    };

    const { data } = await apiClient.get<{ data: JobSearchResult }>('/jobs/search', { params });
    return data.data;
  },

  async getMapPins(filters: JobSearchFilters): Promise<JobMapPin[]> {
    const params = buildBaseFilterParams(filters);
    const { data } = await apiClient.get<{ data: { items: JobMapPin[] } }>('/jobs/map-pins', {
      params,
    });
    return data.data.items;
  },

  async getJobById(id: number): Promise<Job> {
    const { data } = await apiClient.get<{ data: { job: Job } }>(`/jobs/${id}`);
    return data.data.job;
  },

  async getSimilarJobs(id: number): Promise<Job[]> {
    const { data } = await apiClient.get<{ data: { items: Job[] } }>(`/jobs/${id}/similar`);
    return data.data.items;
  },

  async listSkills(): Promise<Skill[]> {
    const { data } = await apiClient.get<{ data: { items: Skill[] } }>('/skills');
    return data.data.items;
  },

  async suggestJobs(q: string, limit = 6): Promise<JobSuggestion[]> {
    const trimmed = q.trim();
    if (!trimmed) {
      return [];
    }
    const { data } = await apiClient.get<{ data: { items: JobSuggestion[] } }>('/jobs/suggest', {
      params: { q: trimmed, limit },
    });
    return data.data.items;
  },
};
