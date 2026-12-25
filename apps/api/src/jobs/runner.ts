import {
  SCHEDULER_INTERVAL_MS,
  WORKER_INTERVAL_MS,
} from './constants.js';
import {
  enqueueDueScheduledAudits,
  processNextAuditJob,
  recoverStaleJobs,
} from '../services/job-service.js';

let schedulerTimer: NodeJS.Timeout | null = null;
let workerTimer: NodeJS.Timeout | null = null;
let workerBusy = false;

const runWorkerTick = async (): Promise<void> => {
  if (workerBusy) {
    return;
  }

  workerBusy = true;
  try {
    await recoverStaleJobs();
    let processed = true;
    while (processed) {
      processed = await processNextAuditJob();
    }
  } catch (error) {
    console.error('Audit worker tick failed', error);
  } finally {
    workerBusy = false;
  }
};

const runSchedulerTick = async (): Promise<void> => {
  try {
    await enqueueDueScheduledAudits();
  } catch (error) {
    console.error('Audit scheduler tick failed', error);
  }
};

/**
 * Starts the in-process scheduler and worker. Request handlers only enqueue jobs.
 */
export const startAuditJobs = (): void => {
  if (schedulerTimer || workerTimer) {
    return;
  }

  void runSchedulerTick();
  void runWorkerTick();

  schedulerTimer = setInterval(() => {
    void runSchedulerTick();
  }, SCHEDULER_INTERVAL_MS);

  workerTimer = setInterval(() => {
    void runWorkerTick();
  }, WORKER_INTERVAL_MS);
};

/**
 * Asks the worker to pick up newly queued jobs without waiting for the interval.
 */
export const kickAuditWorker = (): void => {
  void runWorkerTick();
};

/**
 * Stops background timers during shutdown.
 */
export const stopAuditJobs = (): void => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
};
