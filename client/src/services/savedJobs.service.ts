import type { SavedJobItem } from '../types/application';
import { apiClient } from './api';

export const savedJobsService = {
  async listMine(): Promise<SavedJobItem[]> {
    const { data } = await apiClient.get<{ data: { items: SavedJobItem[] } }>('/saved-jobs');
    return data.data.items;
  },

  async listMyIds(): Promise<number[]> {
    const { data } = await apiClient.get<{ data: { ids: number[] } }>('/saved-jobs/ids');
    return data.data.ids;
  },

  async save(jobId: number): Promise<void> {
    await apiClient.put(`/saved-jobs/${jobId}`);
  },

  async unsave(jobId: number): Promise<void> {
    await apiClient.delete(`/saved-jobs/${jobId}`);
  },
};
