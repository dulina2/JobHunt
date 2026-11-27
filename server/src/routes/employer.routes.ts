import { Router, type Router as ExpressRouter } from 'express';
import { getEmployerStats, listEmployerJobs } from '../controllers/employer.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router: ExpressRouter = Router();

router.get('/stats', authenticate, requireRole('employer', 'admin'), getEmployerStats);
router.get('/jobs', authenticate, requireRole('employer', 'admin'), listEmployerJobs);

export default router;
