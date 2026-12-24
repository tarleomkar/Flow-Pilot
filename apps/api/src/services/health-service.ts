import { getDatabaseStatus } from '../db/connect.js';

/**
 * Health payload returned by `GET /health`.
 */
export const healthResponseSchema = {
  status: ['ok', 'degraded'] as const,
};

export type HealthStatus = {
  status: 'ok' | 'degraded';
  service: 'flowpilot-api';
  mongo: 'connected' | 'disconnected';
  timestamp: string;
};

/**
 * Builds the current API and database health snapshot.
 */
export const getHealthStatus = (): HealthStatus => {
  const mongo = getDatabaseStatus();

  return {
    status: mongo === 'connected' ? 'ok' : 'degraded',
    service: 'flowpilot-api',
    mongo,
    timestamp: new Date().toISOString(),
  };
};
