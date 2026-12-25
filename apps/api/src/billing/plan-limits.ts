import { getPlan, type PlanId } from './plans.js';

/**
 * Website row used when applying a plan downgrade.
 */
export type QuotaWebsite = {
  readonly id: string;
  readonly createdAt: Date;
};

/**
 * Result of applying a website quota.
 */
export type WebsiteQuotaSplit = {
  readonly keepIds: string[];
  readonly pauseIds: string[];
};

/**
 * Effective plan used for limits. Past-due paid plans fall back to Free.
 *
 * @param planId - Stored plan.
 * @param status - Subscription status.
 * @returns Plan id whose limits apply.
 */
export const getEffectivePlanId = (
  planId: PlanId,
  status: 'active' | 'past_due' | 'canceled',
): PlanId => {
  if (status === 'past_due' || status === 'canceled') {
    return 'free';
  }

  return planId;
};

/**
 * Returns whether a schedule interval is allowed for a plan.
 *
 * @param planId - Plan to check.
 * @param intervalMinutes - Requested interval.
 * @returns True when the interval is at least the plan minimum.
 */
export const isScheduleAllowed = (
  planId: PlanId,
  intervalMinutes: number,
): boolean => intervalMinutes >= getPlan(planId).minScheduleMinutes;

/**
 * Returns whether another website can be added.
 *
 * @param planId - Plan to check.
 * @param activeWebsiteCount - Current active websites.
 * @returns True when the plan still has capacity.
 */
export const canAddWebsite = (
  planId: PlanId,
  activeWebsiteCount: number,
): boolean => {
  const limit = getPlan(planId).websiteLimit;
  return limit === null || activeWebsiteCount < limit;
};

/**
 * Keeps the oldest websites up to the plan limit and pauses the rest.
 *
 * @param websites - User websites.
 * @param planId - Plan whose quota applies.
 * @returns Ids to keep active and ids to pause.
 */
export const splitWebsitesByQuota = (
  websites: readonly QuotaWebsite[],
  planId: PlanId,
): WebsiteQuotaSplit => {
  const limit = getPlan(planId).websiteLimit;
  const ordered = [...websites].sort(
    (left, right) => left.createdAt.getTime() - right.createdAt.getTime(),
  );

  if (limit === null) {
    return {
      keepIds: ordered.map((website) => website.id),
      pauseIds: [],
    };
  }

  return {
    keepIds: ordered.slice(0, limit).map((website) => website.id),
    pauseIds: ordered.slice(limit).map((website) => website.id),
  };
};
