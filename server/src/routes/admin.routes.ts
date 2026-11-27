import { Router, type Router as ExpressRouter } from 'express';
import {
  listAllCompanies,
  listAllJobs,
  listAuditLogs,
  updateCompanyVerification,
  updateJobStatus,
} from '../controllers/admin.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router: ExpressRouter = Router();

router.use(authenticate, requireRole('admin'));

router.get('/moderation/jobs', listAllJobs);
router.patch('/moderation/jobs/:id/status', updateJobStatus);
router.get('/moderation/companies', listAllCompanies);
router.patch('/moderation/companies/:id/verify', updateCompanyVerification);
router.get('/audit-logs', listAuditLogs);

export default router;
