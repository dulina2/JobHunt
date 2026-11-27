import { Router, type Router as ExpressRouter } from 'express';
import {
  listSavedJobIds,
  listSavedJobs,
  saveJob,
  unsaveJob,
} from '../controllers/savedJob.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validateParams } from '../middleware/validate.js';
import { savedJobParamSchema } from '../validators/application.validator.js';

const router: ExpressRouter = Router();

router.get('/', authenticate, listSavedJobs);
router.get('/ids', authenticate, listSavedJobIds);
router.put('/:jobId', authenticate, validateParams(savedJobParamSchema), saveJob);
router.delete('/:jobId', authenticate, validateParams(savedJobParamSchema), unsaveJob);

export default router;
