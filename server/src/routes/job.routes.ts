import { Router, type Router as ExpressRouter } from 'express';
import {
  createJob,
  deleteJob,
  getJob,
  getJobMapPins,
  getSimilarJobs,
  listJobs,
  listMyJobs,
  searchJobs,
  suggestJobs,
  updateJob,
} from '../controllers/job.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  createJobSchema,
  jobIdParamSchema,
  jobListQuerySchema,
  jobMapPinsQuerySchema,
  jobSearchQuerySchema,
  jobSuggestQuerySchema,
  updateJobSchema,
} from '../validators/job.validator.js';

const router: ExpressRouter = Router();

router.get('/', validateQuery(jobListQuerySchema), listJobs);
router.get('/search', validateQuery(jobSearchQuerySchema), searchJobs);
router.get('/suggest', validateQuery(jobSuggestQuerySchema), suggestJobs);
router.get('/map-pins', validateQuery(jobMapPinsQuerySchema), getJobMapPins);
router.get(
  '/mine',
  authenticate,
  requireRole('employer', 'admin'),
  validateQuery(jobListQuerySchema),
  listMyJobs,
);
router.get('/:id/similar', validateParams(jobIdParamSchema), getSimilarJobs);
router.get('/:id', validateParams(jobIdParamSchema), getJob);

router.post(
  '/',
  authenticate,
  requireRole('employer', 'admin'),
  validateBody(createJobSchema),
  createJob,
);

router.patch(
  '/:id',
  authenticate,
  requireRole('employer', 'admin'),
  validateParams(jobIdParamSchema),
  validateBody(updateJobSchema),
  updateJob,
);

router.delete(
  '/:id',
  authenticate,
  requireRole('employer', 'admin'),
  validateParams(jobIdParamSchema),
  deleteJob,
);

export default router;
