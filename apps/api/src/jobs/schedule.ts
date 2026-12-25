import { getPlan, type PlanId } from '../billing/plans.js';

/**
 * Allowed schedule choices shown in the UI.
 */
export const SCHEDULE_CHOICES = [15, 60, 24 * 60] as const;

/**
 * Clamps a stored interval up to the plan minimum.
 *
 * @param planId - Effective plan.
 * @param intervalMinutes - Stored or requested interval.
 * @returns Interval the worker may use.
 */
export const clampScheduleMinutes = (
  planId: PlanId,
  intervalMinutes: number | null | undefined,
): number => {
  const minimum = getPlan(planId).minScheduleMinutes;
  if (!intervalMinutes || intervalMinutes < minimum) {
    return minimum;
  }
  return intervalMinutes;
};

/**
 * Returns the next run time after a successful schedule tick.
 *
 * @param from - Time the slot was claimed.
 * @param intervalMinutes - Effective interval.
 * @returns Next scheduled time.
 */
export const getNextRunAt = (from: Date, intervalMinutes: number): Date =>
  new Date(from.getTime() + intervalMinutes * 60 * 1000);
