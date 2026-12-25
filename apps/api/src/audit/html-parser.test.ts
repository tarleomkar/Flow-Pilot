import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSitemapPresent, parseHtmlPage } from './html-parser.js';

const HTML = `
<!doctype html>
<html>
  <head>
    <title>Example Domain Home</title>
    <meta name="description" content="A real public example site." />
    <script type="application/ld+json">{"@type":"WebSite"}</script>
  </head>
  <body>
    <h1>Example Domain</h1>
    <img src="/logo.png" alt="Logo" />
    <img src="/hero.png" />
    <a href="/about">About</a>
    <a href="https://other.test/out">Out</a>
  </body>
</html>
`;

describe('html parser', () => {
  it('extracts title, meta, headings, alt text, links, and schema', () => {
    const parsed = parseHtmlPage(HTML, 'https://example.com/');

    assert.equal(parsed.title, 'Example Domain Home');
    assert.equal(parsed.metaDescription, 'A real public example site.');
    assert.equal(parsed.h1Count, 1);
    assert.equal(parsed.imageCount, 2);
    assert.equal(parsed.imagesMissingAlt, 1);
    assert.deepEqual(parsed.internalLinks, ['https://example.com/about']);
    assert.equal(parsed.hasStructuredData, true);
  });

  it('detects sitemap XML', () => {
    assert.equal(
      isSitemapPresent(200, '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'),
      true,
    );
    assert.equal(isSitemapPresent(404, 'not found'), false);
  });
});
