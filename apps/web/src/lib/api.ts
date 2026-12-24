/**
 * Public API base URL used by the Next.js app.
 */
export const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/**
 * Health payload returned by the Express API.
 */
export type HealthStatus = {
  status: 'ok' | 'degraded';
  service: 'flowpilot-api';
  mongo: 'connected' | 'disconnected';
  timestamp: string;
};

/**
 * Fetches API and MongoDB health from Express.
 *
 * @returns Parsed health payload.
 * @throws {Error} When the API is unreachable or returns a non-JSON body.
 */
export const fetchHealth = async (): Promise<HealthStatus> => {
  const response = await fetch(`${apiBaseUrl}/health`, {
    cache: 'no-store',
  });

  if (!response.ok && response.status !== 503) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return (await response.json()) as HealthStatus;
};
