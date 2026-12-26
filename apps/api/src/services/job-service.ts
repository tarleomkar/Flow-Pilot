import { crawlWebsite, CrawlError } from '../audit/crawler.js';
import { getPlan } from '../billing/plans.js';
import { JOB_LOCK_MS, JOB_MAX_ATTEMPTS } from '../jobs/constants.js';
import { getNextAttemptAt } from '../jobs/backoff.js';
import {
  initialRunKey,
  manualRunKey,
  scheduledRunKey,
} from '../jobs/run-key.js';
import {
  clampScheduleMinutes,
  getNextRunAt,
} from '../jobs/schedule.js';
import { isTransientAuditError } from '../jobs/transient-error.js';
import { AuditJob, type AuditJobDocument } from '../models/audit-job.js';
import { AuditRun, type AuditRunDocument } from '../models/audit-run.js';
import { Website, type WebsiteDocument } from '../models/website.js';
import { AppError } from '../utils/app-error.js';
import { getUserPlanContext } from './plan-limit-service.js';
import { attachAuditSuggestions } from './suggestion-service.js';

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 11000;

/**
 * Creates a queued audit run and job, or returns the existing run for the same key.
 *
 * @param website - Website to audit.
 * @param trigger - Why the audit was requested.
 * @param runKey - Idempotent processed-run key.
 * @returns Audit run document.
 */
export const enqueueAuditJob = async (
  website: WebsiteDocument,
  trigger: AuditRunDocument['trigger'],
  runKey: string,
): Promise<AuditRunDocument> => {
  if (website.status === 'paused') {
    throw new AppError('Paused websites cannot be audited', 403);
  }

  const existingRun = await AuditRun.findOne({ runKey });
  if (existingRun) {
    return existingRun;
  }

  const { effectivePlanId } = await getUserPlanContext(website.userId.toString());
  const priority = getPlan(effectivePlanId).jobPriority;

  try {
    const run = await AuditRun.create({
      userId: website.userId,
      websiteId: website._id,
      status: 'queued',
      runKey,
      trigger,
      attempts: 0,
      startedAt: new Date(),
    });

    await AuditJob.create({
      userId: website.userId,
      websiteId: website._id,
      runKey,
      trigger,
      status: 'queued',
      priority,
      attempts: 0,
      maxAttempts: JOB_MAX_ATTEMPTS,
      nextAttemptAt: new Date(),
      auditRunId: run._id,
    });

    return run;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const duplicate = await AuditRun.findOne({ runKey });
      if (duplicate) {
        return duplicate;
      }
    }
    throw error;
  }
};

/**
 * Enqueues the first audit for a newly added website.
 *
 * @param website - Saved website.
 * @returns Queued audit run.
 */
export const enqueueInitialAudit = async (
  website: WebsiteDocument,
): Promise<AuditRunDocument> =>
  enqueueAuditJob(website, 'initial', initialRunKey(website._id.toString()));

/**
 * Enqueues a manual audit, reusing an in-flight run when one exists.
 *
 * @param website - Website to audit.
 * @returns Queued or in-flight audit run.
 */
export const enqueueManualAudit = async (
  website: WebsiteDocument,
): Promise<AuditRunDocument> => {
  const inFlight = await AuditRun.findOne({
    websiteId: website._id,
    status: { $in: ['queued', 'running'] },
  }).sort({ createdAt: -1 });

  if (inFlight) {
    return inFlight;
  }

  return enqueueAuditJob(
    website,
    'manual',
    manualRunKey(website._id.toString(), new Date()),
  );
};

/**
 * Claims due websites and enqueues scheduled jobs without duplicating a slot.
 *
 * @param now - Current time.
 * @returns Number of jobs created.
 */
export const enqueueDueScheduledAudits = async (
  now: Date = new Date(),
): Promise<number> => {
  const dueWebsites = await Website.find({
    status: 'active',
    $or: [
      { nextRunAt: { $lte: now } },
      { nextRunAt: null },
      { nextRunAt: { $exists: false } },
    ],
  });

  let created = 0;

  for (const website of dueWebsites) {
    const { effectivePlanId } = await getUserPlanContext(
      website.userId.toString(),
    );
    const interval = clampScheduleMinutes(
      effectivePlanId,
      website.scheduleMinutes,
    );
    const slotAt = website.nextRunAt ?? website.createdAt;
    const runKey = scheduledRunKey(website._id.toString(), slotAt);

    const before = await AuditJob.findOne({ runKey });
    await enqueueAuditJob(website, 'scheduled', runKey);

    website.scheduleMinutes = interval;
    website.nextRunAt = getNextRunAt(now, interval);
    await website.save();
    if (!before) {
      created += 1;
    }
  }

  return created;
};

const claimNextJob = async (now: Date): Promise<AuditJobDocument | null> =>
  AuditJob.findOneAndUpdate(
    {
      status: { $in: ['queued', 'retrying'] },
      nextAttemptAt: { $lte: now },
      $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }],
    },
    {
      status: 'running',
      lockedUntil: new Date(now.getTime() + JOB_LOCK_MS),
    },
    { sort: { priority: -1, nextAttemptAt: 1 }, returnDocument: 'after' },
  );

const lockWebsite = async (
  websiteId: string,
  runKey: string,
  now: Date,
): Promise<WebsiteDocument | null> =>
  Website.findOneAndUpdate(
    {
      _id: websiteId,
      status: 'active',
      $or: [
        { auditLockedUntil: null },
        { auditLockedUntil: { $lt: now } },
        { auditLockKey: runKey },
      ],
    },
    {
      auditLockedUntil: new Date(now.getTime() + JOB_LOCK_MS),
      auditLockKey: runKey,
    },
    { returnDocument: 'after' },
  );

const unlockWebsite = async (websiteId: string, runKey: string): Promise<void> => {
  await Website.updateOne(
    { _id: websiteId, auditLockKey: runKey },
    { auditLockedUntil: null, auditLockKey: null },
  );
};

const finishJob = async (
  job: AuditJobDocument,
  status: 'completed' | 'failed',
  lastError: string | null,
): Promise<void> => {
  job.status = status;
  job.lastError = lastError;
  job.lockedUntil = null;
  await job.save();
};

/**
 * Executes one claimed job. Safe to call again after a crash because `runKey`
 * reuses the same audit run.
 *
 * @param job - Claimed job.
 */
export const processAuditJob = async (job: AuditJobDocument): Promise<void> => {
  const now = new Date();
  const currentWebsite = await Website.findById(job.websiteId);

  if (!currentWebsite || currentWebsite.status === 'paused') {
    await finishJob(job, 'failed', 'Website is paused or missing');
    if (job.auditRunId) {
      await AuditRun.updateOne(
        { _id: job.auditRunId, status: { $in: ['queued', 'running'] } },
        {
          status: 'failed',
          failureReason: 'Website is paused or missing',
          finishedAt: now,
        },
      );
    }
    return;
  }

  const website = await lockWebsite(job.websiteId.toString(), job.runKey, now);

  if (!website) {
    job.status = 'queued';
    job.lockedUntil = null;
    job.nextAttemptAt = new Date(now.getTime() + 5_000);
    await job.save();
    return;
  }

  const run =
    (job.auditRunId ? await AuditRun.findById(job.auditRunId) : null) ??
    (await AuditRun.findOne({ runKey: job.runKey }));

  if (!run) {
    await finishJob(job, 'failed', 'Audit run record is missing');
    await unlockWebsite(website._id.toString(), job.runKey);
    return;
  }

  if (run.status === 'completed') {
    await finishJob(job, 'completed', null);
    await unlockWebsite(website._id.toString(), job.runKey);
    return;
  }

  job.attempts += 1;
  run.status = 'running';
  run.attempts = job.attempts;
  run.startedAt = run.startedAt ?? now;
  await Promise.all([job.save(), run.save()]);

  try {
    const report = await crawlWebsite(website.url);
    run.report = report;
    await run.save();
    await attachAuditSuggestions(run, website.userId.toString());
    run.status = 'completed';
    run.failureReason = null;
    run.finishedAt = new Date();
    await run.save();
    await finishJob(job, 'completed', null);
  } catch (error) {
    const reason =
      error instanceof CrawlError
        ? error.message
        : error instanceof Error
          ? error.message
          : 'The audit failed';
    const transient = isTransientAuditError(error);
    const canRetry = transient && job.attempts < job.maxAttempts;

    if (canRetry) {
      job.status = 'retrying';
      job.lastError = reason;
      job.lockedUntil = null;
      job.nextAttemptAt = getNextAttemptAt(job.attempts);
      run.status = 'queued';
      run.failureReason = reason;
      await Promise.all([job.save(), run.save()]);
    } else {
      run.status = 'failed';
      run.failureReason = reason;
      run.report = null;
      run.suggestions = null;
      run.suggestionError = null;
      run.finishedAt = new Date();
      await run.save();
      await finishJob(job, 'failed', reason);
    }
  } finally {
    await unlockWebsite(website._id.toString(), job.runKey);
  }
};

/**
 * Claims and processes the next available job, if any.
 *
 * @returns Whether a job was processed.
 */
export const processNextAuditJob = async (): Promise<boolean> => {
  const job = await claimNextJob(new Date());
  if (!job) {
    return false;
  }

  try {
    await processAuditJob(job);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Worker failed';
    job.status = 'retrying';
    job.lastError = reason;
    job.lockedUntil = null;
    job.nextAttemptAt = getNextAttemptAt(Math.max(1, job.attempts));
    await job.save();
  }

  return true;
};

/**
 * Recovers jobs left running after a crash once their lock expires.
 *
 * @param now - Current time.
 */
export const recoverStaleJobs = async (now: Date = new Date()): Promise<void> => {
  await AuditJob.updateMany(
    {
      status: 'running',
      lockedUntil: { $lt: now },
    },
    {
      status: 'retrying',
      lockedUntil: null,
      nextAttemptAt: now,
    },
  );
};
