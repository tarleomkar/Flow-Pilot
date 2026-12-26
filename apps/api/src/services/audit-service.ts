import { isValidObjectId } from 'mongoose';
import type { AuditReport } from '../audit/types.js';
import type { AiSuggestion } from '../ai/suggestion-schema.js';
import { kickAuditWorker } from '../jobs/runner.js';
import { AuditRun, type AuditRunDocument } from '../models/audit-run.js';
import { Website, type WebsiteDocument } from '../models/website.js';
import { AppError } from '../utils/app-error.js';
import { enqueueManualAudit } from './job-service.js';
import { readStoredSuggestions } from './suggestion-service.js';

/**
 * Public audit run returned by the API.
 */
export type AuditRunView = {
  id: string;
  websiteId: string;
  status: AuditRunDocument['status'];
  trigger: AuditRunDocument['trigger'];
  attempts: number;
  failureReason: string | null;
  report: AuditReport | null;
  suggestions: AiSuggestion[] | null;
  suggestionError: string | null;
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
  trigger: run.trigger ?? 'manual',
  attempts: run.attempts ?? 0,
  failureReason: run.failureReason ?? null,
  report: (run.report as AuditReport | null) ?? null,
  suggestions: readStoredSuggestions(run.suggestions),
  suggestionError: run.suggestionError ?? null,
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
 * Enqueues a manual audit. The crawl runs in the background worker.
 *
 * @param userId - Owner id.
 * @param websiteId - Website id.
 * @returns Queued or in-flight audit run.
 */
export const startWebsiteAudit = async (
  userId: string,
  websiteId: string,
): Promise<AuditRunView> => {
  const website = await getOwnedWebsite(userId, websiteId);
  const run = await enqueueManualAudit(website);
  kickAuditWorker();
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
