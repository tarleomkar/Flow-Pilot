import { BACKOFF_BASE_MS } from './constants.js';

/**
 * Returns exponential backoff delay for a failed attempt.
 *
 * Attempt 1 waits 30s, attempt 2 waits 2m, attempt 3 waits 8m.
 *
 * @param attempt - 1-based attempt number that just failed.
 * @returns Delay in milliseconds.
 */
export const getBackoffMs = (attempt: number): number => {
  const safeAttempt = Math.max(1, attempt);
  return BACKOFF_BASE_MS * 4 ** (safeAttempt - 1);
};

/**
 * Returns the next retry timestamp after a transient failure.
 *
 * @param attempt - 1-based attempt number that just failed.
 * @param now - Current time.
 * @returns Next attempt time.
 */
export const getNextAttemptAt = (attempt: number, now: Date = new Date()): Date =>
  new Date(now.getTime() + getBackoffMs(attempt));
