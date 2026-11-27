import { Router, type Router as ExpressRouter } from 'express';
import { listSkills } from '../controllers/job.controller.js';

const router: ExpressRouter = Router();

router.get('/', listSkills);

export default router;
