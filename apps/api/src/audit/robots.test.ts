import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isAllowedByRobots, parseRobotsTxt } from './robots.js';

const ROBOTS = `
User-agent: *
Disallow: /private
Allow: /private/public

User-agent: FlowPilotBot
Disallow: /no-bot
`;

describe('robots.txt', () => {
  it('parses groups and sitemap lines', () => {
    const rules = parseRobotsTxt(`${ROBOTS}\nSitemap: https://example.com/sitemap.xml`);
    assert.equal(rules.groups.length, 2);
    assert.deepEqual(rules.sitemaps, ['https://example.com/sitemap.xml']);
  });

  it('lets a longer Allow override a Disallow', () => {
    const rules = parseRobotsTxt(ROBOTS);
    assert.equal(isAllowedByRobots(rules, '/private/secret', 'OtherBot'), false);
    assert.equal(
      isAllowedByRobots(rules, '/private/public/page', 'OtherBot'),
      true,
    );
  });

  it('uses the FlowPilotBot group when it is present', () => {
    const rules = parseRobotsTxt(ROBOTS);
    assert.equal(isAllowedByRobots(rules, '/no-bot'), false);
    assert.equal(isAllowedByRobots(rules, '/private'), true);
  });

  it('allows every path when robots.txt is missing', () => {
    assert.equal(isAllowedByRobots(null, '/anything'), true);
  });
});
