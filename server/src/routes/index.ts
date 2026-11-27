import { Router, type Router as ExpressRouter } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../docs/openapi.js';
import applicationRoutes from './application.routes.js';
import authRoutes from './auth.routes.js';
import companyRoutes from './company.routes.js';
import healthRoutes from './health.routes.js';
import jobRoutes from './job.routes.js';
import savedJobRoutes from './savedJob.routes.js';
import skillRoutes from './skill.routes.js';
import employerRoutes from './employer.routes.js';
import adminRoutes from './admin.routes.js';

const apiRouter: ExpressRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/companies', companyRoutes);
apiRouter.use('/jobs', jobRoutes);
apiRouter.use('/skills', skillRoutes);
apiRouter.use('/applications', applicationRoutes);
apiRouter.use('/saved-jobs', savedJobRoutes);
apiRouter.use('/employer', employerRoutes);
apiRouter.use('/admin', adminRoutes);

apiRouter.get('/openapi.json', (_req, res) => {
  res.status(200).json(openApiSpec);
});

// Scope relaxed inline style/script CSP strictly to Swagger UI docs route
apiRouter.use(
  '/docs',
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
      },
    },
  }),
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec),
);

export default apiRouter;
