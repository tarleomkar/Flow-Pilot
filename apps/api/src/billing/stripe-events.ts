import type { BillingEvent } from './billing-provider.js';
import { PAID_PLAN_IDS, type PaidPlanId } from './plans.js';

/**
 * Minimal Stripe event shape used to sync FlowPilot plans.
 */
export type StripeWebhookEvent = {
  readonly id: string;
  readonly type: string;
  readonly data: {
    readonly object: Record<string, unknown>;
  };
};

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

/**
 * Reads a Stripe id from a string or an expanded object.
 *
 * @param value - Stripe id field.
 * @returns The id when present.
 */
const readId = (value: unknown): string | undefined => {
  const direct = readString(value);
  if (direct) {
    return direct;
  }

  if (typeof value === 'object' && value !== null && 'id' in value) {
    return readString((value as { id: unknown }).id);
  }

  return undefined;
};

/**
 * Reads the subscription id from an invoice, including the parent payload.
 *
 * @param object - Invoice object from a Stripe event.
 * @returns Subscription id when present.
 */
const readInvoiceSubscriptionId = (
  object: Record<string, unknown>,
): string | undefined => {
  const direct = readId(object.subscription);
  if (direct) {
    return direct;
  }

  const parent = object.parent;
  if (typeof parent !== 'object' || parent === null) {
    return undefined;
  }

  const details = (parent as Record<string, unknown>).subscription_details;
  if (typeof details !== 'object' || details === null) {
    return undefined;
  }

  return readId((details as Record<string, unknown>).subscription);
};

const readPaidPlan = (value: unknown): PaidPlanId | undefined =>
  typeof value === 'string' &&
  (PAID_PLAN_IDS as readonly string[]).includes(value)
    ? (value as PaidPlanId)
    : undefined;

const readMetadata = (
  object: Record<string, unknown>,
): Record<string, unknown> =>
  typeof object.metadata === 'object' && object.metadata !== null
    ? (object.metadata as Record<string, unknown>)
    : {};

/**
 * Maps a verified Stripe event onto the internal billing event shape.
 * Unhandled event types return null so the webhook can acknowledge them.
 *
 * @param event - Verified Stripe event.
 * @returns Normalized billing event, or null when ignored.
 */
export const mapStripeEvent = (
  event: StripeWebhookEvent,
): BillingEvent | null => {
  const object = event.data.object;
  const metadata = readMetadata(object);

  if (event.type === 'checkout.session.completed') {
    const userId =
      readString(metadata.userId) ?? readString(object.client_reference_id);
    const plan = readPaidPlan(metadata.plan);
    if (!userId || !plan) {
      return null;
    }

    return {
      id: event.id,
      type: 'payment.succeeded',
      userId,
      plan,
      checkoutId: readString(metadata.checkoutId),
      stripeCustomerId: readId(object.customer),
      stripeSubscriptionId: readId(object.subscription),
    };
  }

  if (event.type === 'invoice.payment_failed') {
    const userId = readString(metadata.userId) ?? '';
    const stripeCustomerId = readId(object.customer);
    if (!userId && !stripeCustomerId) {
      return null;
    }

    return {
      id: event.id,
      type: 'payment.failed',
      userId,
      stripeCustomerId,
      stripeSubscriptionId: readInvoiceSubscriptionId(object),
    };
  }

  if (event.type === 'customer.subscription.deleted') {
    const userId = readString(metadata.userId) ?? '';
    const stripeCustomerId = readId(object.customer);
    if (!userId && !stripeCustomerId) {
      return null;
    }

    return {
      id: event.id,
      type: 'subscription.canceled',
      userId,
      plan: 'free',
      stripeCustomerId,
      stripeSubscriptionId: readId(object.id),
    };
  }

  if (event.type === 'customer.subscription.updated') {
    const userId = readString(metadata.userId) ?? '';
    const status = readString(object.status);
    const stripeCustomerId = readId(object.customer);
    if ((!userId && !stripeCustomerId) || !status) {
      return null;
    }

    if (status === 'past_due' || status === 'unpaid') {
      return {
        id: event.id,
        type: 'payment.failed',
        userId,
        stripeCustomerId,
        stripeSubscriptionId: readId(object.id),
      };
    }

    if (status === 'canceled') {
      return {
        id: event.id,
        type: 'subscription.canceled',
        userId,
        plan: 'free',
        stripeCustomerId,
        stripeSubscriptionId: readId(object.id),
      };
    }
  }

  return null;
};
