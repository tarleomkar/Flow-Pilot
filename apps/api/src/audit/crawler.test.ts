import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { crawlWebsite, CrawlError } from './crawler.js';
import type { FetchedResource, ResourceFetcher } from './types.js';

const html = (title: string, links: string[] = []): string => `
<!doctype html>
<html>
  <head>
    <title>${title}</title>
    <meta name="description" content="Fixture page for crawler tests." />
  </head>
  <body>
    <h1>${title}</h1>
    ${links.map((href) => `<a href="${href}">${href}</a>`).join('')}
  </body>
</html>
`;

const resource = (
  url: string,
  overrides: Partial<FetchedResource> = {},
): FetchedResource => ({
  requestedUrl: url,
  finalUrl: url,
  status: 200,
  ok: true,
  elapsedMs: 120,
  bytes: 800,
  contentType: 'text/html',
  body: html('Fixture page title'),
  networkError: null,
  ...overrides,
});

describe('crawler', () => {
  it('crawls the homepage plus internal pages and returns a report', async () => {
    const fetchResource: ResourceFetcher = async (url) => {
      if (url.endsWith('/robots.txt')) {
        return resource(url, {
          contentType: 'text/plain',
          body: 'User-agent: *\nDisallow:',
        });
      }
      if (url.endsWith('/sitemap.xml')) {
        return resource(url, {
          contentType: 'application/xml',
          body: '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
        });
      }
      if (url === 'https://example.com/' || url === 'https://example.com') {
        return resource('https://example.com/', {
          body: html('Example Domain Home', ['/about', '/contact']),
        });
      }
      return resource(url, { body: html(`Page ${url}`) });
    };

    const report = await crawlWebsite('https://example.com/', fetchResource);

    assert.equal(report.url, 'https://example.com/');
    assert.ok(report.crawledPages.length >= 2);
    assert.ok(report.overallScore > 0);
    assert.equal(report.checks.robotsTxt, true);
    assert.equal(report.checks.sitemapXml, true);
  });

  it('fails when the homepage is down', async () => {
    const fetchResource: ResourceFetcher = async (url) =>
      resource(url, {
        status: 0,
        ok: false,
        networkError: 'connect timeout',
        body: '',
      });

    await assert.rejects(
      () => crawlWebsite('https://example.com/', fetchResource),
      (error: unknown) =>
        error instanceof CrawlError && error.message.includes('down'),
    );
  });

  it('fails when the homepage is blocked', async () => {
    const fetchResource: ResourceFetcher = async (url) =>
      resource(url, { status: 403, ok: false, body: 'blocked' });

    await assert.rejects(
      () => crawlWebsite('https://example.com/', fetchResource),
      (error: unknown) =>
        error instanceof CrawlError && error.message.includes('blocked'),
    );
  });
});
