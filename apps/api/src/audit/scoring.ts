import lodash from 'lodash';

const { clamp, mean, round } = lodash;
import {
  LARGE_PAGE_BYTES,
  SLOW_RESPONSE_MS,
  VERY_SLOW_RESPONSE_MS,
} from './constants.js';
import type {
  AuditIssue,
  AuditReport,
  CategoryScores,
  ParsedPage,
} from './types.js';

/**
 * Facts collected by the crawler before scoring.
 */
export type ScoreInput = {
  readonly url: string;
  readonly crawledPages: readonly string[];
  readonly homepageStatus: number;
  readonly responseTimeMs: number;
  readonly pageSizeBytes: number;
  readonly robotsTxt: boolean;
  readonly sitemapXml: boolean;
  readonly pages: ReadonlyArray<{ url: string; parsed: ParsedPage }>;
  readonly sampledLinks: number;
  readonly brokenLinks: number;
};

const issue = (
  code: string,
  severity: AuditIssue['severity'],
  page: string,
  message: string,
): AuditIssue => ({ code, severity, page, message });

/**
 * Scores crawled facts into category scores, an overall score, and issues.
 *
 * @param input - Crawl facts.
 * @returns Structured audit report.
 */
export const scoreAudit = (input: ScoreInput): AuditReport => {
  const issues: AuditIssue[] = [];
  const homepage = input.pages[0];
  const https = input.url.startsWith('https://');

  let httpsScore = 100;
  if (!https) {
    httpsScore = 0;
    issues.push(
      issue('missing_https', 'error', input.url, 'The site is not served over HTTPS'),
    );
  }

  let availability = 100;
  if (input.homepageStatus < 200 || input.homepageStatus >= 400) {
    availability -= 50;
    issues.push(
      issue(
        'bad_status',
        'error',
        input.url,
        `Homepage returned status ${input.homepageStatus}`,
      ),
    );
  }

  let performance = 100;
  if (input.responseTimeMs > VERY_SLOW_RESPONSE_MS) {
    performance -= 40;
    issues.push(
      issue(
        'very_slow_response',
        'error',
        input.url,
        `Homepage responded in ${input.responseTimeMs} ms`,
      ),
    );
  } else if (input.responseTimeMs > SLOW_RESPONSE_MS) {
    performance -= 20;
    issues.push(
      issue(
        'slow_response',
        'warning',
        input.url,
        `Homepage responded in ${input.responseTimeMs} ms`,
      ),
    );
  }

  if (input.pageSizeBytes > LARGE_PAGE_BYTES) {
    performance -= 20;
    issues.push(
      issue(
        'large_page',
        'warning',
        input.url,
        `Homepage HTML is ${input.pageSizeBytes} bytes`,
      ),
    );
  }

  let seo = 100;
  for (const page of input.pages) {
    if (!page.parsed.title) {
      seo -= 15;
      issues.push(issue('missing_title', 'error', page.url, 'Title tag is missing'));
    } else if (page.parsed.title.length < 10 || page.parsed.title.length > 70) {
      seo -= 5;
      issues.push(
        issue(
          'title_length',
          'warning',
          page.url,
          'Title should be between 10 and 70 characters',
        ),
      );
    }

    if (!page.parsed.metaDescription) {
      seo -= 10;
      issues.push(
        issue(
          'missing_meta_description',
          'warning',
          page.url,
          'Meta description is missing',
        ),
      );
    }

    if (page.parsed.h1Count === 0) {
      seo -= 10;
      issues.push(issue('missing_h1', 'warning', page.url, 'H1 heading is missing'));
    } else if (page.parsed.h1Count > 1) {
      seo -= 5;
      issues.push(
        issue('multiple_h1', 'info', page.url, 'Page has more than one H1 heading'),
      );
    }
  }

  const imageCount = input.pages.reduce(
    (total, page) => total + page.parsed.imageCount,
    0,
  );
  const missingAlt = input.pages.reduce(
    (total, page) => total + page.parsed.imagesMissingAlt,
    0,
  );
  let accessibility = 100;
  if (imageCount > 0) {
    accessibility = round(((imageCount - missingAlt) / imageCount) * 100);
    if (missingAlt > 0) {
      issues.push(
        issue(
          'missing_alt',
          'warning',
          homepage?.url ?? input.url,
          `${missingAlt} of ${imageCount} images are missing alt text`,
        ),
      );
    }
  }

  let crawlability = 100;
  if (!input.robotsTxt) {
    crawlability -= 25;
    issues.push(
      issue('missing_robots', 'info', input.url, 'robots.txt was not found'),
    );
  }
  if (!input.sitemapXml) {
    crawlability -= 25;
    issues.push(
      issue('missing_sitemap', 'warning', input.url, 'sitemap.xml was not found'),
    );
  }
  if (input.brokenLinks > 0) {
    crawlability -= Math.min(50, input.brokenLinks * 10);
    issues.push(
      issue(
        'broken_internal_links',
        'warning',
        input.url,
        `${input.brokenLinks} of ${input.sampledLinks} sampled internal links failed`,
      ),
    );
  }

  const structuredData = input.pages.some((page) => page.parsed.hasStructuredData);
  const structuredDataScore = structuredData ? 100 : 0;
  if (!structuredData) {
    issues.push(
      issue(
        'missing_structured_data',
        'info',
        input.url,
        'No schema.org structured data was found',
      ),
    );
  }

  const categories: CategoryScores = {
    https: clamp(httpsScore, 0, 100),
    availability: clamp(availability, 0, 100),
    performance: clamp(performance, 0, 100),
    seo: clamp(seo, 0, 100),
    accessibility: clamp(accessibility, 0, 100),
    crawlability: clamp(crawlability, 0, 100),
    structuredData: structuredDataScore,
  };

  return {
    url: input.url,
    crawledPages: input.crawledPages,
    overallScore: round(mean(Object.values(categories))),
    categories,
    issues,
    pagespeed: {
      source: 'mock',
      lcpMs: null,
      cls: null,
      inpMs: null,
    },
    checks: {
      https,
      homepageStatus: input.homepageStatus,
      responseTimeMs: input.responseTimeMs,
      pageSizeBytes: input.pageSizeBytes,
      robotsTxt: input.robotsTxt,
      sitemapXml: input.sitemapXml,
      structuredData,
      sampledLinks: input.sampledLinks,
      brokenLinks: input.brokenLinks,
    },
  };
};
