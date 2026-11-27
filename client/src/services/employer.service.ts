import { apiClient } from './api';

export interface EmployerStats {
  activeJobs: number;
  totalApplications: number;
  hiredApplications: number;
  conversionRate: number;
}

export interface EmployerJob {
  id: number;
  title: string;
  slug: string;
  status: string;
  city: string;
  companyName: string;
  createdAt: string;
  applicantCount: number;
  hiredCount: number;
}

export const employerService = {
  async getStats(): Promise<EmployerStats> {
    const { data } = await apiClient.get<{ data: EmployerStats }>('/employer/stats');
    return data.data;
  },

  async listJobs(
    page = 1,
    limit = 10,
  ): Promise<{
    items: EmployerJob[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { data } = await apiClient.get<{
      data: {
        items: EmployerJob[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      };
    }>(`/employer/jobs?page=${page}&limit=${limit}`);
    return data.data;
  },
};
