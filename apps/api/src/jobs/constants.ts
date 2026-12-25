/**
 * Background audit worker limits.
 */
export const JOB_MAX_ATTEMPTS = 3;

export const JOB_LOCK_MS = 3 * 60 * 1000;

export const SCHEDULER_INTERVAL_MS = 15_000;

export const WORKER_INTERVAL_MS = 2_000;

export const BACKOFF_BASE_MS = 30_000;
