import { load } from 'cheerio';
import type { ParsedPage } from './types.js';

const SKIP_PROTOCOLS = new Set(['mailto:', 'tel:', 'javascript:', 'data:']);

/**
 * Collects unique same-host http(s) links from a page.
 *
 * @param hrefs - Raw href values.
 * @param pageUrl - Absolute page URL.
 * @returns Internal absolute URLs.
 */
export const collectInternalLinks = (
  hrefs: readonly string[],
  pageUrl: string,
): string[] => {
  const base = new URL(pageUrl);
  const links = new Set<string>();

  for (const href of hrefs) {
    const trimmed = href.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    let resolved: URL;
    try {
      resolved = new URL(trimmed, base);
    } catch {
      continue;
    }

    if (SKIP_PROTOCOLS.has(resolved.protocol)) {
      continue;
    }

    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      continue;
    }

    if (resolved.hostname !== base.hostname) {
      continue;
    }

    resolved.hash = '';
    links.add(resolved.toString());
  }

  return [...links];
};

/**
 * Extracts audit facts from an HTML document.
 *
 * @param html - Page HTML.
 * @param pageUrl - Absolute page URL used to resolve links.
 * @returns Parsed page facts.
 */
export const parseHtmlPage = (html: string, pageUrl: string): ParsedPage => {
  const $ = load(html);
  const title = $('title').first().text().trim() || null;
  const metaDescription =
    $('meta[name="description"]').attr('content')?.trim() || null;
  const h1Count = $('h1').length;
  const images = $('img');
  let imagesMissingAlt = 0;

  images.each((_, element) => {
    const alt = $(element).attr('alt');
    if (alt === undefined || alt.trim() === '') {
      imagesMissingAlt += 1;
    }
  });

  const hrefs = $('a[href]')
    .map((_, element) => $(element).attr('href') ?? '')
    .get();

  const jsonLd = $('script[type="application/ld+json"]').length;
  const schemaOrg = $('[itemtype*="schema.org"]').length;

  return {
    title,
    metaDescription,
    h1Count,
    imageCount: images.length,
    imagesMissingAlt,
    internalLinks: collectInternalLinks(hrefs, pageUrl),
    hasStructuredData: jsonLd > 0 || schemaOrg > 0,
  };
};

/**
 * Returns whether a sitemap response looks like XML sitemap content.
 *
 * @param status - HTTP status.
 * @param body - Response body.
 * @returns True when a sitemap is present.
 */
export const isSitemapPresent = (status: number, body: string): boolean => {
  if (status < 200 || status >= 300) {
    return false;
  }

  const lowered = body.toLowerCase();
  return (
    lowered.includes('<urlset') ||
    lowered.includes('<sitemapindex') ||
    lowered.includes('http://www.sitemaps.org/schemas/sitemap')
  );
};
