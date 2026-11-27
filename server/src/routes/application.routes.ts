import { Router, type Router as ExpressRouter } from 'express';
import {
  createApplication,
  deleteApplication,
  downloadApplicationResume,
  getMyApplication,
  listMyApplications,
  updateApplication,
} from '../controllers/application.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { resumeUploadMiddleware } from '../utils/resumeStorage.js';
import {
  applicationIdParamSchema,
  createApplicationSchema,
  updateApplicationSchema,
} from '../validators/application.validator.js';

const router: ExpressRouter = Router();

router.get('/', authenticate, requireRole('seeker', 'admin'), listMyApplications);
router.get(
  '/:id',
  authenticate,
  requireRole('seeker', 'admin'),
  validateParams(applicationIdParamSchema),
  getMyApplication,
);
router.get(
  '/:id/resume',
  authenticate,
  requireRole('seeker', 'employer', 'admin'),
  validateParams(applicationIdParamSchema),
  downloadApplicationResume,
);
router.post(
  '/',
  authenticate,
  requireRole('seeker', 'admin'),
  resumeUploadMiddleware,
  validateBody(createApplicationSchema),
  createApplication,
);
router.patch(
  '/:id',
  authenticate,
  requireRole('seeker', 'admin'),
  validateParams(applicationIdParamSchema),
  validateBody(updateApplicationSchema),
  updateApplication,
);
router.delete(
  '/:id',
  authenticate,
  requireRole('seeker', 'admin'),
  validateParams(applicationIdParamSchema),
  deleteApplication,
);

export default router;
