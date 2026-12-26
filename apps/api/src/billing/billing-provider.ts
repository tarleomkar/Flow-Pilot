import type { PaidPlanId, PlanId } from './plans.js';

/**
 * Billing events that sync subscription state.
 */
export const BILLING_EVENT_TYPES = [
  'payment.succeeded',
  'plan.changed',
  'subscription.canceled',
  'payment.failed',
] as const;

export type BillingEventType = (typeof BILLING_EVENT_TYPES)[number];

/**
 * Normalized billing event after provider verification.
 */
export type BillingEvent = {
  readonly id: string;
  readonly type: BillingEventType;
  readonly userId: string;
  readonly plan?: PlanId;
  readonly checkoutId?: string;
  readonly stripeCustomerId?: string;
  readonly stripeSubscriptionId?: string;
};

/**
 * Checkout session created by a billing provider.
 */
export type CheckoutSessionResult = {
  readonly checkoutId: string;
  readonly plan: PaidPlanId;
  readonly url?: string;
};

/**
 * Provider-agnostic billing interface. Mock and real gateways implement this.
 */
export type BillingProvider = {
  readonly name: 'mock' | 'stripe';
  createCheckout: (input: {
    userId: string;
    plan: PaidPlanId;
  }) => Promise<CheckoutSessionResult>;
  signEvent: (event: BillingEvent) => {
    rawBody: string;
    signature: string;
  };
  parseWebhook: (rawBody: string, signature: string | undefined) => BillingEvent;
};
