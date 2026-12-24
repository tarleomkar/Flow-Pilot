import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { healthRouter } from './routes/health-routes.js';

/**
 * Creates the Express application with shared middleware and routes.
 */
export const createApp = (): express.Express => {
  const app = express();

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
    }),
  );
  app.use(express.json());

  app.get('/', (_req, res) => {
    res.json({
      name: 'FlowPilot API',
      health: '/health',
    });
  });

  app.use('/health', healthRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
};
