import { isValidObjectId } from 'mongoose';
import { validateWebsiteUrl } from '../audit/url-validation.js';
import { Website, type WebsiteDocument } from '../models/website.js';
import { AppError } from '../utils/app-error.js';
import {
  getLatestAudit,
  runWebsiteAudit,
  toAuditRunView,
  type AuditRunView,
} from './audit-service.js';
import { assertCanAddWebsite } from './plan-limit-service.js';

/**
 * Public website returned by the API.
 */
export type WebsiteView = {
  id: string;
  url: string;
  hostname: string;
  status: WebsiteDocument['status'];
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
  createdAt: website.createdAt.toISOString(),
  latestAudit,
});

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 11000;

/**
 * Validates a live public URL, saves the website, and runs the first audit.
 *
 * @param userId - Owner id.
 * @param rawUrl - URL from the client.
 * @returns Saved website with the first audit.
 */
export const createWebsite = async (
  userId: string,
  rawUrl: string,
): Promise<WebsiteView> => {
  const url = await validateWebsiteUrl(rawUrl);
  await assertCanAddWebsite(userId);

  try {
    const website = await Website.create({
      userId,
      url,
      hostname: new URL(url).hostname,
      status: 'active',
    });
    const audit = await runWebsiteAudit(website);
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
    websites.map(async (website) =>
      toWebsiteView(website, await getLatestAudit(website._id.toString())),
    ),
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

  return toWebsiteView(
    website,
    await getLatestAudit(website._id.toString()),
  );
};
