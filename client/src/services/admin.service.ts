import { apiClient } from './api';

export interface AdminJob {
  id: number;
  title: string;
  status: string;
  city: string;
  companyName: string;
  postedBy: string;
  createdAt: string;
}

export interface AdminCompany {
  id: number;
  name: string;
  slug: string;
  isVerified: boolean;
  ownerEmail: string;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  userId: number | null;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export const adminService = {
  async listJobs(
    page = 1,
    limit = 15,
  ): Promise<{
    items: AdminJob[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { data } = await apiClient.get<{
      data: {
        items: AdminJob[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      };
    }>(`/admin/moderation/jobs?page=${page}&limit=${limit}`);
    return data.data;
  },

  async updateJobStatus(jobId: number, status: string): Promise<void> {
    await apiClient.patch(`/admin/moderation/jobs/${jobId}/status`, { status });
  },

  async listCompanies(): Promise<AdminCompany[]> {
    const { data } = await apiClient.get<{ data: { items: AdminCompany[] } }>(
      '/admin/moderation/companies',
    );
    return data.data.items;
  },

  async updateCompanyVerification(companyId: number, isVerified: boolean): Promise<void> {
    await apiClient.patch(`/admin/moderation/companies/${companyId}/verify`, { isVerified });
  },

  async listAuditLogs(): Promise<AuditLog[]> {
    const { data } = await apiClient.get<{ data: { items: AuditLog[] } }>('/admin/audit-logs');
    return data.data.items;
  },
};
