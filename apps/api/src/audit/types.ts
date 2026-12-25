/**
 * Severity used in audit issues.
 */
export type IssueSeverity = 'error' | 'warning' | 'info';

/**
 * One finding from a website audit.
 */
export type AuditIssue = {
  readonly code: string;
  readonly severity: IssueSeverity;
  readonly page: string;
  readonly message: string;
};

/**
 * Category scores that roll up into the overall score.
 */
export type CategoryScores = {
  readonly https: number;
  readonly availability: number;
  readonly performance: number;
  readonly seo: number;
  readonly accessibility: number;
  readonly crawlability: number;
  readonly structuredData: number;
};

/**
 * Mocked Core Web Vitals used when PageSpeed Insights is skipped.
 */
export type PagespeedSnapshot = {
  readonly source: 'mock';
  readonly lcpMs: null;
  readonly cls: null;
  readonly inpMs: null;
};

/**
 * Structured JSON report stored on a completed audit run.
 */
export type AuditReport = {
  readonly url: string;
  readonly crawledPages: readonly string[];
  readonly overallScore: number;
  readonly categories: CategoryScores;
  readonly issues: readonly AuditIssue[];
  readonly pagespeed: PagespeedSnapshot;
  readonly checks: {
    readonly https: boolean;
    readonly homepageStatus: number;
    readonly responseTimeMs: number;
    readonly pageSizeBytes: number;
    readonly robotsTxt: boolean;
    readonly sitemapXml: boolean;
    readonly structuredData: boolean;
    readonly sampledLinks: number;
    readonly brokenLinks: number;
  };
};

/**
 * Parsed facts from one HTML page.
 */
export type ParsedPage = {
  readonly title: string | null;
  readonly metaDescription: string | null;
  readonly h1Count: number;
  readonly imageCount: number;
  readonly imagesMissingAlt: number;
  readonly internalLinks: readonly string[];
  readonly hasStructuredData: boolean;
};

/**
 * Result of one crawler HTTP request.
 */
export type FetchedResource = {
  readonly requestedUrl: string;
  readonly finalUrl: string;
  readonly status: number;
  readonly ok: boolean;
  readonly elapsedMs: number;
  readonly bytes: number;
  readonly contentType: string;
  readonly body: string;
  readonly networkError: string | null;
};

/**
 * Fetch function used by the crawler. Tests inject a fake.
 */
export type ResourceFetcher = (url: string) => Promise<FetchedResource>;
