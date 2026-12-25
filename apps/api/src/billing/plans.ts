import { z } from 'zod';

/**
 * Subscription plan identifiers.
 */
export const PLAN_IDS = ['free', 'pro', 'business'] as const;

export const planIdSchema = z.enum(PLAN_IDS);

export type PlanId = z.infer<typeof planIdSchema>;

/**
 * Paid plans that require mock checkout.
 */
export const PAID_PLAN_IDS = ['pro', 'business'] as const;

export type PaidPlanId = (typeof PAID_PLAN_IDS)[number];

/**
 * Catalog entry used by billing and plan-limit checks.
 */
export type PlanDefinition = {
  readonly id: PlanId;
  readonly name: string;
  readonly priceMonthlyUsd: number;
  readonly websiteLimit: number | null;
  readonly minScheduleMinutes: number;
  readonly aiSuggestions: boolean;
  readonly jobPriority: number;
};

/**
 * Assessment plans. `websiteLimit: null` means unlimited.
 */
export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    priceMonthlyUsd: 0,
    websiteLimit: 1,
    minScheduleMinutes: 24 * 60,
    aiSuggestions: false,
    jobPriority: 0,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceMonthlyUsd: 19,
    websiteLimit: 10,
    minScheduleMinutes: 60,
    aiSuggestions: true,
    jobPriority: 1,
  },
  business: {
    id: 'business',
    name: 'Business',
    priceMonthlyUsd: 49,
    websiteLimit: null,
    minScheduleMinutes: 15,
    aiSuggestions: true,
    jobPriority: 2,
  },
};

/**
 * Returns the catalog entry for a plan id.
 *
 * @param planId - Plan identifier.
 * @returns Plan definition.
 */
export const getPlan = (planId: PlanId): PlanDefinition => PLANS[planId];

/**
 * Lists plans in upgrade order.
 *
 * @returns Plan catalog.
 */
export const listPlans = (): PlanDefinition[] =>
  PLAN_IDS.map((planId) => PLANS[planId]);
