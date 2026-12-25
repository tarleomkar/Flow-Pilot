import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getBackoffMs } from './backoff.js';
import { clampScheduleMinutes } from './schedule.js';
import { scheduledRunKey } from './run-key.js';
import { isTransientAuditError } from './transient-error.js';
import { CrawlError } from '../audit/crawler.js';

describe('background jobs', () => {
  it('uses exponential backoff delays', () => {
    assert.equal(getBackoffMs(1), 30_000);
    assert.equal(getBackoffMs(2), 120_000);
    assert.equal(getBackoffMs(3), 480_000);
  });

  it('builds a stable scheduled run key for one slot', () => {
    const slot = new Date('2026-12-25T10:00:00.000Z');
    assert.equal(
      scheduledRunKey('site-1', slot),
      'sched:site-1:2026-12-25T10:00:00.000Z',
    );
  });

  it('clamps a Pro hourly schedule up to daily on Free limits', () => {
    assert.equal(clampScheduleMinutes('free', 60), 24 * 60);
    assert.equal(clampScheduleMinutes('pro', 60), 60);
    assert.equal(clampScheduleMinutes('business', 15), 15);
  });

  it('retries timeouts and network failures only', () => {
    assert.equal(
      isTransientAuditError(new CrawlError('The site is down or did not respond', true)),
      true,
    );
    assert.equal(
      isTransientAuditError(new CrawlError('robots.txt disallows crawling the homepage')),
      false,
    );
    assert.equal(isTransientAuditError(new Error('network timeout')), true);
  });
});
