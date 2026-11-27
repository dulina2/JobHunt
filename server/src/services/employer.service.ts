import { employerRepository } from '../repositories/employer.repository.js';

export const employerService = {
  async getStats(userId: number) {
    return employerRepository.getStats(userId);
  },
  async listEmployerJobs(userId: number, page: number, limit: number) {
    return employerRepository.listEmployerJobs(userId, page, limit);
  },
};
