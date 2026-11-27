import { Router, type Router as ExpressRouter } from 'express';
import {
  createCompany,
  deleteCompany,
  getCompany,
  listCompanies,
  listMyCompanies,
  updateCompany,
} from '../controllers/company.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  companyIdParamSchema,
  companyListQuerySchema,
  createCompanySchema,
  updateCompanySchema,
} from '../validators/company.validator.js';

const router: ExpressRouter = Router();

router.get('/', validateQuery(companyListQuerySchema), listCompanies);
router.get('/mine', authenticate, requireRole('employer', 'admin'), listMyCompanies);
router.get('/:id', validateParams(companyIdParamSchema), getCompany);

router.post(
  '/',
  authenticate,
  requireRole('employer', 'admin'),
  validateBody(createCompanySchema),
  createCompany,
);

router.patch(
  '/:id',
  authenticate,
  requireRole('employer', 'admin'),
  validateParams(companyIdParamSchema),
  validateBody(updateCompanySchema),
  updateCompany,
);

router.delete(
  '/:id',
  authenticate,
  requireRole('employer', 'admin'),
  validateParams(companyIdParamSchema),
  deleteCompany,
);

export default router;
