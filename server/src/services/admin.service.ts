import { adminRepository } from '../repositories/admin.repository.js';

export const adminService = {
  async listAllJobs(page: number, limit: number) {
    return adminRepository.listAllJobs(page, limit);
  },
  async updateJobStatus(jobId: number, status: string, adminUserId: number, ip: string | null) {
    await adminRepository.updateJobStatus(jobId, status);
    await adminRepository.logAction({
      userId: adminUserId,
      action: 'UPDATE_JOB_STATUS',
      entityType: 'job',
      entityId: jobId,
      details: `Status updated to ${status}`,
      ipAddress: ip,
    });
  },
  async listAllCompanies() {
    return adminRepository.listAllCompanies();
  },
  async updateCompanyVerification(
    companyId: number,
    isVerified: boolean,
    adminUserId: number,
    ip: string | null,
  ) {
    await adminRepository.updateCompanyVerification(companyId, isVerified);
    await adminRepository.logAction({
      userId: adminUserId,
      action: 'UPDATE_COMPANY_VERIFICATION',
      entityType: 'company',
      entityId: companyId,
      details: `Verification set to ${isVerified}`,
      ipAddress: ip,
    });
  },
  async listAuditLogs(limit = 50) {
    return adminRepository.listAuditLogs(limit);
  },
};
