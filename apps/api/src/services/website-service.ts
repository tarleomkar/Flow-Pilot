import { isValidObjectId } from 'mongoose';
import { validateWebsiteUrl } from '../audit/url-validation.js';
import { getPlan } from '../billing/plans.js';
import { kickAuditWorker } from '../jobs/runner.js';
import { clampScheduleMinutes, getNextRunAt } from '../jobs/schedule.js';
import { AuditJob } from '../models/audit-job.js';
import { AuditRun } from '../models/audit-run.js';
import { Website, type WebsiteDocument } from '../models/website.js';
import { AppError } from '../utils/app-error.js';
import {
  getLatestAudit,
  toAuditRunView,
  type AuditRunView,
} from './audit-service.js';
import { enqueueInitialAudit, enqueueManualAudit } from './job-service.js';
import {
  assertCanAddWebsite,
  assertScheduleAllowed,
  getUserPlanContext,
} from './plan-limit-service.js';

/**
 * Public website returned by the API.
 */
export type WebsiteView = {
  id: string;
  url: string;
  hostname: string;
  status: WebsiteDocument['status'];
  scheduleMinutes: number;
  nextRunAt: string | null;
  createdAt: string;
  latestAudit: AuditRunView | null;
};

/**
 * Maps a website and its latest audit to the public API shape.
 *
 * @param website - Website document.
 * @param latestAudit - Newest audit run, if any.
 * @returns Public website.
 */
export const toWebsiteView = (
  website: WebsiteDocument,
  latestAudit: AuditRunView | null,
): WebsiteView => ({
  id: website._id.toString(),
  url: website.url,
  hostname: website.hostname,
  status: website.status,
  scheduleMinutes: website.scheduleMinutes ?? 24 * 60,
  nextRunAt: website.nextRunAt ? website.nextRunAt.toISOString() : null,
  createdAt: website.createdAt.toISOString(),
  latestAudit,
});

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 11000;

/**
 * Backfills schedule fields for websites created before background jobs.
 *
 * @param website - Website document.
 * @returns Website with schedule defaults.
 */
const ensureScheduleFields = async (
  website: WebsiteDocument,
): Promise<WebsiteDocument> => {
  if (website.scheduleMinutes && website.nextRunAt) {
    return website;
  }

  const { effectivePlanId } = await getUserPlanContext(website.userId.toString());
  website.scheduleMinutes = clampScheduleMinutes(
    effectivePlanId,
    website.scheduleMinutes,
  );
  website.nextRunAt =
    website.nextRunAt ?? getNextRunAt(new Date(), website.scheduleMinutes);
  await website.save();
  return website;
};

/**
 * Validates a live public URL, saves the website, and enqueues the first audit.
 *
 * @param userId - Owner id.
 * @param rawUrl - URL from the client.
 * @param intervalMinutes - Optional schedule. Defaults to the plan minimum.
 * @returns Saved website with the queued first audit.
 */
export const createWebsite = async (
  userId: string,
  rawUrl: string,
  intervalMinutes?: number,
): Promise<WebsiteView> => {
  const url = await validateWebsiteUrl(rawUrl);
  await assertCanAddWebsite(userId);
  const { effectivePlanId } = await getUserPlanContext(userId);
  const scheduleMinutes =
    intervalMinutes ?? getPlan(effectivePlanId).minScheduleMinutes;
  await assertScheduleAllowed(userId, scheduleMinutes);

  try {
    const website = await Website.create({
      userId,
      url,
      hostname: new URL(url).hostname,
      status: 'active',
      scheduleMinutes,
      nextRunAt: getNextRunAt(new Date(), scheduleMinutes),
    });
    const audit = await enqueueInitialAudit(website);
    kickAuditWorker();
    return toWebsiteView(website, toAuditRunView(audit));
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError('This website is already added', 409);
    }
    throw error;
  }
};

/**
 * Lists websites owned by the user.
 *
 * @param userId - Owner id.
 * @returns Websites with latest audit summaries.
 */
export const listWebsites = async (userId: string): Promise<WebsiteView[]> => {
  const websites = await Website.find({ userId }).sort({ createdAt: 1 });
  return Promise.all(
    websites.map(async (website) => {
      const ready = await ensureScheduleFields(website);
      return toWebsiteView(ready, await getLatestAudit(ready._id.toString()));
    }),
  );
};

/**
 * Loads one website owned by the user.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @returns Public website.
 */
export const getWebsite = async (
  userId: string,
  websiteId: string,
): Promise<WebsiteView> => {
  if (!isValidObjectId(websiteId)) {
    throw new AppError('Website not found', 404);
  }

  const website = await Website.findOne({ _id: websiteId, userId });
  if (!website) {
    throw new AppError('Website not found', 404);
  }

  const ready = await ensureScheduleFields(website);
  return toWebsiteView(ready, await getLatestAudit(ready._id.toString()));
};

/**
 * Updates a website schedule after checking the plan minimum.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @param intervalMinutes - Requested interval.
 * @returns Updated website.
 */
export const updateWebsiteSchedule = async (
  userId: string,
  websiteId: string,
  intervalMinutes: number,
): Promise<WebsiteView> => {
  if (!isValidObjectId(websiteId)) {
    throw new AppError('Website not found', 404);
  }

  await assertScheduleAllowed(userId, intervalMinutes);

  const website = await Website.findOne({ _id: websiteId, userId });
  if (!website) {
    throw new AppError('Website not found', 404);
  }

  if (website.status === 'paused') {
    throw new AppError('Paused websites cannot change schedule', 403);
  }

  website.scheduleMinutes = intervalMinutes;
  website.nextRunAt = getNextRunAt(new Date(), intervalMinutes);
  await website.save();

  return toWebsiteView(
    website,
    await getLatestAudit(website._id.toString()),
  );
};

/**
 * Edits a website URL and/or schedule.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @param input - Fields to change.
 * @returns Updated website.
 */
export const updateWebsite = async (
  userId: string,
  websiteId: string,
  input: { url?: string; intervalMinutes?: number },
): Promise<WebsiteView> => {
  if (!isValidObjectId(websiteId)) {
    throw new AppError('Website not found', 404);
  }

  const website = await Website.findOne({ _id: websiteId, userId });
  if (!website) {
    throw new AppError('Website not found', 404);
  }

  if (input.intervalMinutes !== undefined) {
    if (website.status === 'paused') {
      throw new AppError('Paused websites cannot change schedule', 403);
    }
    await assertScheduleAllowed(userId, input.intervalMinutes);
    website.scheduleMinutes = input.intervalMinutes;
    website.nextRunAt = getNextRunAt(new Date(), input.intervalMinutes);
  }

  const previousUrl = website.url;
  if (input.url !== undefined) {
    const url = await validateWebsiteUrl(input.url);
    website.url = url;
    website.hostname = new URL(url).hostname;
  }

  try {
    await website.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError('This website is already added', 409);
    }
    throw error;
  }

  if (website.status === 'active' && website.url !== previousUrl) {
    await enqueueManualAudit(website);
    kickAuditWorker();
  }

  return toWebsiteView(
    website,
    await getLatestAudit(website._id.toString()),
  );
};

/**
 * Pauses or resumes a website. Resume checks the plan quota.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @param status - Next website status.
 * @returns Updated website.
 */
export const updateWebsiteStatus = async (
  userId: string,
  websiteId: string,
  status: 'active' | 'paused',
): Promise<WebsiteView> => {
  if (!isValidObjectId(websiteId)) {
    throw new AppError('Website not found', 404);
  }

  const website = await Website.findOne({ _id: websiteId, userId });
  if (!website) {
    throw new AppError('Website not found', 404);
  }

  if (status === 'active' && website.status === 'paused') {
    await assertCanAddWebsite(userId);
    website.nextRunAt = getNextRunAt(new Date(), website.scheduleMinutes);
  }

  website.status = status;
  await website.save();

  return toWebsiteView(
    website,
    await getLatestAudit(website._id.toString()),
  );
};

/**
 * Deletes a website owned by the user, plus its jobs and audit history.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 */
export const deleteWebsite = async (
  userId: string,
  websiteId: string,
): Promise<void> => {
  if (!isValidObjectId(websiteId)) {
    throw new AppError('Website not found', 404);
  }

  const website = await Website.findOne({ _id: websiteId, userId });
  if (!website) {
    throw new AppError('Website not found', 404);
  }

  await Promise.all([
    AuditJob.deleteMany({ websiteId: website._id }),
    AuditRun.deleteMany({ websiteId: website._id }),
    website.deleteOne(),
  ]);
};
