import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { scoreAudit } from './scoring.js';
import type { ParsedPage } from './types.js';

const healthyPage: ParsedPage = {
  title: 'Example Domain Home Page',
  metaDescription: 'A real public example site used for audits.',
  h1Count: 1,
  imageCount: 2,
  imagesMissingAlt: 0,
  internalLinks: ['https://example.com/about'],
  hasStructuredData: true,
};

describe('audit scoring', () => {
  it('scores a healthy HTTPS homepage near 100', () => {
    const report = scoreAudit({
      url: 'https://example.com/',
      crawledPages: ['https://example.com/'],
      homepageStatus: 200,
      responseTimeMs: 240,
      pageSizeBytes: 12_000,
      robotsTxt: true,
      sitemapXml: true,
      pages: [{ url: 'https://example.com/', parsed: healthyPage }],
      sampledLinks: 1,
      brokenLinks: 0,
    });

    assert.equal(report.overallScore, 100);
    assert.equal(report.pagespeed.source, 'mock');
    assert.equal(report.issues.length, 0);
  });

  it('drops the score when HTTPS, title, and sitemap are missing', () => {
    const report = scoreAudit({
      url: 'http://example.com/',
      crawledPages: ['http://example.com/'],
      homepageStatus: 200,
      responseTimeMs: 240,
      pageSizeBytes: 12_000,
      robotsTxt: true,
      sitemapXml: false,
      pages: [
        {
          url: 'http://example.com/',
          parsed: { ...healthyPage, title: null, hasStructuredData: false },
        },
      ],
      sampledLinks: 1,
      brokenLinks: 0,
    });

    assert.ok(report.overallScore < 80);
    assert.equal(report.categories.https, 0);
    assert.ok(report.issues.some((issue) => issue.code === 'missing_https'));
    assert.ok(report.issues.some((issue) => issue.code === 'missing_title'));
  });
});
