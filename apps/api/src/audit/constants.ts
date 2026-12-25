/**
 * Shared crawler limits and identity for website audits.
 */
export const CRAWLER_USER_AGENT =
  'FlowPilotBot/1.0 (+https://flowpilot.local; website audit)';

export const CRAWL_TIMEOUT_MS = 10_000;

export const MAX_HTML_BYTES = 2_000_000;

export const MAX_INTERNAL_PAGES = 5;

export const MAX_LINK_SAMPLE = 8;

export const SLOW_RESPONSE_MS = 2_000;

export const VERY_SLOW_RESPONSE_MS = 5_000;

export const LARGE_PAGE_BYTES = 1_500_000;
