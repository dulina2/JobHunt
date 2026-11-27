import { Router, type Router as ExpressRouter } from 'express';
import {
  getCsrf,
  getLinkedInUrl,
  linkedinCallback,
  login,
  logout,
  me,
  refresh,
  register,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import {
  loginRateLimiter,
  refreshRateLimiter,
  registerRateLimiter,
} from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

const router: ExpressRouter = Router();

router.get('/csrf', getCsrf);
router.post('/register', registerRateLimiter, validateBody(registerSchema), register);
router.post('/login', loginRateLimiter, validateBody(loginSchema), login);
router.post('/refresh', refreshRateLimiter, verifyCsrf, refresh);
router.post('/logout', verifyCsrf, logout);
router.get('/me', authenticate, me);
router.get('/linkedin/url', getLinkedInUrl);
router.get(['/linkedin/callback', '/linkedin/callback/'], linkedinCallback);

export default router;
