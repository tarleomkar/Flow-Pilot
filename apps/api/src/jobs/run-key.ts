/**
 * Builds the idempotent key for a scheduled audit slot.
 *
 * @param websiteId - Website id.
 * @param slotAt - Scheduled slot timestamp.
 * @returns Unique processed-run key.
 */
export const scheduledRunKey = (websiteId: string, slotAt: Date): string =>
  `sched:${websiteId}:${slotAt.toISOString()}`;

/**
 * Builds the idempotent key for the first audit after a website is added.
 *
 * @param websiteId - Website id.
 * @returns Unique processed-run key.
 */
export const initialRunKey = (websiteId: string): string =>
  `init:${websiteId}`;

/**
 * Builds a unique key for a manual audit request.
 *
 * @param websiteId - Website id.
 * @param requestedAt - Request time.
 * @returns Unique processed-run key.
 */
export const manualRunKey = (websiteId: string, requestedAt: Date): string =>
  `manual:${websiteId}:${requestedAt.toISOString()}`;
