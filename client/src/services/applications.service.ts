import type { ApplicationItem, ApplicationStatus } from '../types/application';
import { apiClient } from './api';

export const applicationsService = {
  async listMine(): Promise<ApplicationItem[]> {
    const { data } = await apiClient.get<{ data: { items: ApplicationItem[] } }>('/applications');
    return data.data.items;
  },

  async create(payload: {
    jobId: number;
    status?: 'saved' | 'applied';
    coverLetter?: string;
    seekerNotes?: string;
    resumeFile?: File | null;
  }): Promise<ApplicationItem> {
    if (payload.resumeFile) {
      const formData = new FormData();
      formData.append('jobId', String(payload.jobId));
      formData.append('status', payload.status ?? 'applied');
      if (payload.coverLetter?.trim()) {
        formData.append('coverLetter', payload.coverLetter.trim());
      }
      if (payload.seekerNotes?.trim()) {
        formData.append('seekerNotes', payload.seekerNotes.trim());
      }
      formData.append('resume', payload.resumeFile);

      const { data } = await apiClient.post<{ data: { application: ApplicationItem } }>(
        '/applications',
        formData,
        {
          headers: { 'Content-Type': undefined },
        },
      );
      return data.data.application;
    }

    const { data } = await apiClient.post<{ data: { application: ApplicationItem } }>(
      '/applications',
      {
        jobId: payload.jobId,
        status: payload.status ?? 'applied',
        ...(payload.coverLetter?.trim() ? { coverLetter: payload.coverLetter.trim() } : {}),
        ...(payload.seekerNotes?.trim() ? { seekerNotes: payload.seekerNotes.trim() } : {}),
      },
    );
    return data.data.application;
  },

  async update(
    id: number,
    payload: {
      status?: ApplicationStatus;
      seekerNotes?: string | null;
      note?: string;
    },
  ): Promise<ApplicationItem> {
    const { data } = await apiClient.patch<{ data: { application: ApplicationItem } }>(
      `/applications/${id}`,
      payload,
    );
    return data.data.application;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/applications/${id}`);
  },

  async downloadResume(id: number, fallbackFilename: string): Promise<void> {
    const response = await apiClient.get<Blob>(`/applications/${id}/resume`, {
      responseType: 'blob',
    });

    const blobUrl = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fallbackFilename || `resume-${id}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(blobUrl);
  },
};
