import { Router, type Router as ExpressRouter } from 'express';
import { getHealth, getReady } from '../controllers/health.controller.js';

const router: ExpressRouter = Router();

router.get('/', getHealth);
router.get('/ready', getReady);

export default router;
