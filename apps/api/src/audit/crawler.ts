import lodash from 'lodash';

const { take, uniq } = lodash;
import { MAX_INTERNAL_PAGES, MAX_LINK_SAMPLE } from './constants.js';
import { isSitemapPresent, parseHtmlPage } from './html-parser.js';
import { fetchPublicResource } from './http-client.js';
import { isAllowedByRobots, parseRobotsTxt } from './robots.js';
import { scoreAudit } from './scoring.js';
import type { AuditReport, FetchedResource, ResourceFetcher } from './types.js';

/**
 * Crawl failure that should mark the audit run as failed.
 */
export class CrawlError extends Error {
  public readonly transient: boolean;

  /**
   * @param message - Reason stored on the failed run.
   * @param transient - Whether the worker should retry with backoff.
   */
  public constructor(message: string, transient = false) {
    super(message);
    this.name = 'CrawlError';
    this.transient = transient;
  }
}

const isHtml = (resource: FetchedResource): boolean =>
  resource.contentType.includes('html') ||
  resource.body.trimStart().startsWith('<');

const assertHomepageReachable = (homepage: FetchedResource): void => {
  if (homepage.networkError || homepage.status === 0) {
    throw new CrawlError('The site is down or did not respond', true);
  }

  if (homepage.status === 401 || homepage.status === 403) {
    throw new CrawlError(
      `The site blocked the crawler with status ${homepage.status}`,
    );
  }
};

/**
 * Crawls the homepage plus up to five internal pages and scores the result.
 *
 * @param startUrl - Validated website URL.
 * @param fetchResource - HTTP fetcher. Defaults to the public crawler client.
 * @returns Structured audit report.
 */
export const crawlWebsite = async (
  startUrl: string,
  fetchResource: ResourceFetcher = fetchPublicResource,
): Promise<AuditReport> => {
  const start = new URL(startUrl);
  const origin = start.origin;
  const robotsUrl = `${origin}/robots.txt`;
  const sitemapUrl = `${origin}/sitemap.xml`;

  const [robotsResult, sitemapResult, homepage] = await Promise.all([
    fetchResource(robotsUrl),
    fetchResource(sitemapUrl),
    fetchResource(start.toString()),
  ]);

  assertHomepageReachable(homepage);

  const robotsTxtFound =
    robotsResult.status >= 200 &&
    robotsResult.status < 300 &&
    robotsResult.networkError === null;
  const robots = robotsTxtFound ? parseRobotsTxt(robotsResult.body) : null;
  const homepagePath = new URL(homepage.finalUrl).pathname || '/';

  if (!isAllowedByRobots(robots, homepagePath)) {
    throw new CrawlError('robots.txt disallows crawling the homepage');
  }

  if (!isHtml(homepage) && homepage.body.length === 0) {
    throw new CrawlError('The homepage did not return HTML');
  }

  const homepageParsed = parseHtmlPage(homepage.body, homepage.finalUrl);
  const candidateLinks = uniq(homepageParsed.internalLinks).filter((link) => {
    const parsed = new URL(link);
    return (
      parsed.toString() !== homepage.finalUrl &&
      parsed.toString() !== start.toString() &&
      isAllowedByRobots(robots, parsed.pathname || '/')
    );
  });

  const extraUrls = take(candidateLinks, MAX_INTERNAL_PAGES);
  const extraResults = await Promise.all(
    extraUrls.map(async (url) => ({ url, result: await fetchResource(url) })),
  );

  const pages = [
    {
      url: homepage.finalUrl,
      parsed: homepageParsed,
    },
    ...extraResults
      .filter(
        ({ result }) =>
          result.networkError === null && result.status > 0 && isHtml(result),
      )
      .map(({ result }) => ({
        url: result.finalUrl,
        parsed: parseHtmlPage(result.body, result.finalUrl),
      })),
  ];

  const sampled = take(
    uniq(pages.flatMap((page) => page.parsed.internalLinks)),
    MAX_LINK_SAMPLE,
  );
  const sampledResults = await Promise.all(
    sampled.map(async (url) => fetchResource(url)),
  );
  const brokenLinks = sampledResults.filter(
    (result) =>
      result.networkError !== null || result.status < 200 || result.status >= 400,
  ).length;

  return scoreAudit({
    url: homepage.finalUrl,
    crawledPages: pages.map((page) => page.url),
    homepageStatus: homepage.status,
    responseTimeMs: homepage.elapsedMs,
    pageSizeBytes: homepage.bytes,
    robotsTxt: robotsTxtFound,
    sitemapXml: isSitemapPresent(sitemapResult.status, sitemapResult.body),
    pages,
    sampledLinks: sampled.length,
    brokenLinks,
  });
};
