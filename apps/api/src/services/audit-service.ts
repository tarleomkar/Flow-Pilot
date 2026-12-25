import { isValidObjectId } from 'mongoose';
import { crawlWebsite, CrawlError } from '../audit/crawler.js';
import type { AuditReport } from '../audit/types.js';
import { AuditRun, type AuditRunDocument } from '../models/audit-run.js';
import { Website, type WebsiteDocument } from '../models/website.js';
import { AppError } from '../utils/app-error.js';

/**
 * Public audit run returned by the API.
 */
export type AuditRunView = {
  id: string;
  websiteId: string;
  status: AuditRunDocument['status'];
  failureReason: string | null;
  report: AuditReport | null;
  startedAt: string;
  finishedAt: string | null;
};

/**
 * Maps an audit document to the public API shape.
 *
 * @param run - Audit run document.
 * @returns Public audit run.
 */
export const toAuditRunView = (run: AuditRunDocument): AuditRunView => ({
  id: run._id.toString(),
  websiteId: run.websiteId.toString(),
  status: run.status,
  failureReason: run.failureReason ?? null,
  report: (run.report as AuditReport | null) ?? null,
  startedAt: run.startedAt.toISOString(),
  finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
});

/**
 * Loads a website owned by the user.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @returns Website document.
 */
export const getOwnedWebsite = async (
  userId: string,
  websiteId: string,
): Promise<WebsiteDocument> => {
  if (!isValidObjectId(websiteId)) {
    throw new AppError('Website not found', 404);
  }

  const website = await Website.findOne({ _id: websiteId, userId });
  if (!website) {
    throw new AppError('Website not found', 404);
  }
  return website;
};

/**
 * Runs a crawl and stores a completed or failed audit. Never throws to the caller
 * after the run document exists.
 *
 * @param website - Website to audit.
 * @returns Saved audit run.
 */
export const runWebsiteAudit = async (
  website: WebsiteDocument,
): Promise<AuditRunDocument> => {
  if (website.status === 'paused') {
    throw new AppError('Paused websites cannot be audited', 403);
  }

  const run = await AuditRun.create({
    userId: website.userId,
    websiteId: website._id,
    status: 'running',
    startedAt: new Date(),
  });

  try {
    const report = await crawlWebsite(website.url);
    run.status = 'completed';
    run.report = report;
    run.failureReason = null;
    run.finishedAt = new Date();
    await run.save();
    return run;
  } catch (error) {
    const reason =
      error instanceof CrawlError
        ? error.message
        : error instanceof Error
          ? error.message
          : 'The audit failed';

    run.status = 'failed';
    run.failureReason = reason;
    run.report = null;
    run.finishedAt = new Date();
    await run.save();
    return run;
  }
};

/**
 * Starts an audit for a website owned by the user.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @returns Saved audit run.
 */
export const startWebsiteAudit = async (
  userId: string,
  websiteId: string,
): Promise<AuditRunView> => {
  const website = await getOwnedWebsite(userId, websiteId);
  const run = await runWebsiteAudit(website);
  return toAuditRunView(run);
};

/**
 * Lists audit runs for a website owned by the user.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @returns Audit runs, newest first.
 */
export const listWebsiteAudits = async (
  userId: string,
  websiteId: string,
): Promise<AuditRunView[]> => {
  await getOwnedWebsite(userId, websiteId);
  const runs = await AuditRun.find({ userId, websiteId }).sort({ createdAt: -1 });
  return runs.map(toAuditRunView);
};

/**
 * Loads one audit run owned by the user.
 *
 * @param userId - Owner id.
 * @param auditId - Audit run id.
 * @returns Public audit run.
 */
export const getAuditRun = async (
  userId: string,
  auditId: string,
): Promise<AuditRunView> => {
  if (!isValidObjectId(auditId)) {
    throw new AppError('Audit not found', 404);
  }

  const run = await AuditRun.findOne({ _id: auditId, userId });
  if (!run) {
    throw new AppError('Audit not found', 404);
  }
  return toAuditRunView(run);
};

/**
 * Loads the newest audit for a website, if any.
 *
 * @param websiteId - Website id.
 * @returns Latest audit or null.
 */
export const getLatestAudit = async (
  websiteId: string,
): Promise<AuditRunView | null> => {
  const run = await AuditRun.findOne({ websiteId }).sort({ createdAt: -1 });
  return run ? toAuditRunView(run) : null;
};
