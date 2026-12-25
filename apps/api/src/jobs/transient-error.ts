import { CrawlError } from '../audit/crawler.js';

const TRANSIENT_PATTERN =
  /timeout|timed out|network|econnreset|econnrefused|enotfound|eai_again|socket|429|502|503|504|did not respond|fetch failed/i;

/**
 * Returns whether a crawl failure should be retried with backoff.
 *
 * @param error - Thrown crawl or network error.
 * @returns True for timeouts, rate limits, and network failures.
 */
export const isTransientAuditError = (error: unknown): boolean => {
  if (error instanceof CrawlError) {
    return error.transient;
  }

  if (error instanceof Error) {
    return TRANSIENT_PATTERN.test(error.message);
  }

  return false;
};
