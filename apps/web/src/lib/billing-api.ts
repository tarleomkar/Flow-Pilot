import { apiFetch } from '@/lib/auth-api';

/**
 * Plan card returned by the billing API.
 */
export type PlanDefinition = {
  id: 'free' | 'pro' | 'business';
  name: string;
  priceMonthlyUsd: number;
  websiteLimit: number | null;
  minScheduleMinutes: number;
  aiSuggestions: boolean;
  jobPriority: number;
};

/**
 * Current subscription snapshot.
 */
export type SubscriptionView = {
  plan: PlanDefinition['id'];
  status: 'active' | 'past_due' | 'canceled';
  effectivePlan: PlanDefinition['id'];
  websiteLimit: number | null;
  activeWebsites: number;
  pausedWebsites: number;
  minScheduleMinutes: number;
  aiSuggestions: boolean;
};

/**
 * Mock checkout session.
 */
export type CheckoutView = {
  checkoutId: string;
  plan: 'pro' | 'business';
  status: string;
  priceMonthlyUsd: number;
};

/**
 * Loads whether checkout uses Stripe or the mock gateway.
 */
export const fetchBillingProvider = async (): Promise<'mock' | 'stripe'> => {
  const data = await apiFetch<{ provider: 'mock' | 'stripe' }>(
    '/billing/provider',
  );
  return data.provider;
};

/**
 * Loads the public plan catalog.
 */
export const fetchPlans = async (): Promise<PlanDefinition[]> => {
  const data = await apiFetch<{ plans: PlanDefinition[] }>('/billing/plans');
  return data.plans;
};

/**
 * Loads the signed-in user's subscription.
 */
export const fetchSubscription = async (): Promise<SubscriptionView> => {
  const data = await apiFetch<{ subscription: SubscriptionView }>(
    '/billing/subscription',
  );
  return data.subscription;
};

/**
 * Starts checkout or switches to Free.
 */
export const startCheckout = async (
  plan: PlanDefinition['id'],
): Promise<
  | { kind: 'checkout'; checkoutId: string; plan: 'pro' | 'business'; url?: string }
  | { kind: 'subscription'; subscription: SubscriptionView }
> => {
  return apiFetch('/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ plan }),
  });
};

/**
 * Loads a mock checkout session.
 */
export const fetchCheckout = async (
  checkoutId: string,
): Promise<CheckoutView> => {
  const data = await apiFetch<{ checkout: CheckoutView }>(
    `/billing/checkout/${checkoutId}`,
  );
  return data.checkout;
};

/**
 * Completes mock checkout with Pay or Fail.
 */
export const completeMockCheckout = async (
  checkoutId: string,
  outcome: 'success' | 'failed',
): Promise<SubscriptionView> => {
  const data = await apiFetch<{ subscription: SubscriptionView }>(
    '/billing/mock/complete',
    {
      method: 'POST',
      body: JSON.stringify({ checkoutId, outcome }),
    },
  );
  return data.subscription;
};

/**
 * Cancels a paid plan and returns to Free.
 */
export const cancelSubscription = async (): Promise<SubscriptionView> => {
  const data = await apiFetch<{ subscription: SubscriptionView }>(
    '/billing/cancel',
    { method: 'POST' },
  );
  return data.subscription;
};
