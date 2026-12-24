import { Router } from 'express';
import { getHealthStatus } from '../services/health-service.js';

/**
 * Health routes. Mounted at `/health`.
 */
export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const health = getHealthStatus();
  const statusCode = health.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(health);
});
