import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canAddWebsite,
  getEffectivePlanId,
  isScheduleAllowed,
  splitWebsitesByQuota,
} from './plan-limits.js';

describe('plan limits', () => {
  it('blocks a Free user from hourly schedules', () => {
    assert.equal(isScheduleAllowed('free', 60), false);
    assert.equal(isScheduleAllowed('free', 24 * 60), true);
  });

  it('allows Pro hourly and Business 15 minute schedules', () => {
    assert.equal(isScheduleAllowed('pro', 60), true);
    assert.equal(isScheduleAllowed('pro', 15), false);
    assert.equal(isScheduleAllowed('business', 15), true);
  });

  it('enforces website caps', () => {
    assert.equal(canAddWebsite('free', 0), true);
    assert.equal(canAddWebsite('free', 1), false);
    assert.equal(canAddWebsite('pro', 10), false);
    assert.equal(canAddWebsite('business', 40), true);
  });

  it('falls back to Free limits when payment is past due', () => {
    assert.equal(getEffectivePlanId('business', 'past_due'), 'free');
    assert.equal(getEffectivePlanId('pro', 'active'), 'pro');
  });

  it('keeps the oldest website when Business downgrades to Free', () => {
    const websites = Array.from({ length: 40 }, (_, index) => ({
      id: `site-${index + 1}`,
      createdAt: new Date(Date.UTC(2026, 0, index + 1)),
    }));

    const split = splitWebsitesByQuota(websites, 'free');

    assert.deepEqual(split.keepIds, ['site-1']);
    assert.equal(split.pauseIds.length, 39);
    assert.equal(split.pauseIds[0], 'site-2');
  });
});
