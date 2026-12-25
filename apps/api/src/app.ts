import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { adminRouter } from './routes/admin-routes.js';
import { authRouter } from './routes/auth-routes.js';
import { billingRouter } from './routes/billing-routes.js';
import { healthRouter } from './routes/health-routes.js';
import { auditRouter, websiteRouter } from './routes/website-routes.js';

/**
 * Creates the Express application with shared middleware and routes.
 */
export const createApp = (): express.Express => {
  const app = express();

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use('/billing/webhook', express.raw({ type: 'application/json' }));
  app.use(express.json());
  app.use(cookieParser());

  app.get('/', (_req, res) => {
    res.json({
      name: 'FlowPilot API',
      health: '/health',
    });
  });

  app.use('/health', healthRouter);
  app.use('/auth', authRouter);
  app.use('/admin', adminRouter);
  app.use('/billing', billingRouter);
  app.use('/websites', websiteRouter);
  app.use('/audits', auditRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
};
