import { mockBillingProvider } from '../billing/mock-billing-provider.js';
import { stripeBillingProvider } from '../billing/stripe-billing-provider.js';
import { getStripe } from '../billing/stripe-client.js';
import type { BillingEvent } from '../billing/billing-provider.js';
import { isStripeEnabled } from '../config/env.js';
import { getEffectivePlanId } from '../billing/plan-limits.js';
import {
  getPlan,
  listPlans,
  type PaidPlanId,
  type PlanDefinition,
  type PlanId,
} from '../billing/plans.js';
import { BillingEventRecord } from '../models/billing-event.js';
import { CheckoutSession } from '../models/checkout-session.js';
import { User } from '../models/user.js';
import { Website } from '../models/website.js';
import type {
  CheckoutInput,
  MockCompleteInput,
} from '../schemas/billing-schemas.js';
import { AppError } from '../utils/app-error.js';
import {
  applyWebsiteQuota,
  getUserPlanContext,
  readUserPlan,
  type SubscriptionStatus,
} from './plan-limit-service.js';

/**
 * Public subscription snapshot for the billing page.
 */
export type SubscriptionView = {
  plan: PlanId;
  status: SubscriptionStatus;
  effectivePlan: PlanId;
  websiteLimit: number | null;
  activeWebsites: number;
  pausedWebsites: number;
  minScheduleMinutes: number;
  aiSuggestions: boolean;
};

const billingProvider = isStripeEnabled()
  ? stripeBillingProvider
  : mockBillingProvider;

const isPaidPlan = (plan: PlanId): plan is PaidPlanId =>
  plan === 'pro' || plan === 'business';

/**
 * Builds the subscription view for a user.
 *
 * @param userId - User id.
 * @returns Current plan, status, and website counts.
 */
export const getSubscription = async (
  userId: string,
): Promise<SubscriptionView> => {
  const { user, planId, status, effectivePlanId } =
    await getUserPlanContext(userId);
  const plan = getPlan(effectivePlanId);
  const [activeWebsites, pausedWebsites] = await Promise.all([
    Website.countDocuments({ userId: user._id, status: 'active' }),
    Website.countDocuments({ userId: user._id, status: 'paused' }),
  ]);

  return {
    plan: planId,
    status,
    effectivePlan: effectivePlanId,
    websiteLimit: plan.websiteLimit,
    activeWebsites,
    pausedWebsites,
    minScheduleMinutes: plan.minScheduleMinutes,
    aiSuggestions: plan.aiSuggestions,
  };
};

/**
 * Returns the public plan catalog.
 *
 * @returns Plan definitions.
 */
export const getPlanCatalog = (): PlanDefinition[] => listPlans();

const applyPlanState = async (
  userId: string,
  plan: PlanId,
  status: SubscriptionStatus,
): Promise<void> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.plan = plan;
  user.subscriptionStatus = status;
  await user.save();
  await applyWebsiteQuota(userId, getEffectivePlanId(plan, status));
};

/**
 * Applies a verified billing event once.
 *
 * @param event - Normalized provider event.
 * @returns Whether the event changed state or was a duplicate.
 */
export const applyBillingEvent = async (
  event: BillingEvent,
): Promise<{ duplicate: boolean }> => {
  const existing = await BillingEventRecord.findOne({ eventId: event.id });
  if (existing) {
    return { duplicate: true };
  }

  if (event.type === 'payment.succeeded' || event.type === 'plan.changed') {
    if (!event.plan || event.plan === 'free') {
      throw new AppError('Paid plan is required for this billing event', 400);
    }
    await applyPlanState(event.userId, event.plan, 'active');
  } else if (event.type === 'subscription.canceled') {
    await applyPlanState(event.userId, 'free', 'canceled');
  } else {
    const user = await User.findById(event.userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    await applyPlanState(
      event.userId,
      readUserPlan(user),
      'past_due',
    );
  }

  if (event.stripeCustomerId || event.stripeSubscriptionId) {
    const currentUser = await User.findById(event.userId);
    const previousSubscriptionId = currentUser?.stripeSubscriptionId ?? null;

    await User.updateOne(
      { _id: event.userId },
      {
        ...(event.stripeCustomerId
          ? { stripeCustomerId: event.stripeCustomerId }
          : {}),
        ...(event.type === 'subscription.canceled'
          ? { stripeSubscriptionId: null }
          : event.stripeSubscriptionId
            ? { stripeSubscriptionId: event.stripeSubscriptionId }
            : {}),
      },
    );

    if (
      isStripeEnabled() &&
      event.type === 'payment.succeeded' &&
      previousSubscriptionId &&
      event.stripeSubscriptionId &&
      previousSubscriptionId !== event.stripeSubscriptionId
    ) {
      await getStripe().subscriptions.cancel(previousSubscriptionId);
    }
  }

  if (event.checkoutId) {
    await CheckoutSession.updateOne(
      { _id: event.checkoutId },
      {
        status: event.type === 'payment.failed' ? 'failed' : 'completed',
      },
    );
  }

  try {
    await BillingEventRecord.create({
      eventId: event.id,
      type: event.type,
      userId: event.userId,
      processedAt: new Date(),
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    ) {
      return { duplicate: true };
    }
    throw error;
  }

  return { duplicate: false };
};

/**
 * Verifies and processes a provider webhook.
 *
 * @param rawBody - Exact request body.
 * @param signature - Signature header.
 * @returns Processing result.
 */
export const processBillingWebhook = async (
  rawBody: string,
  signature: string | undefined,
): Promise<{ duplicate: boolean }> => {
  const event = billingProvider.parseWebhook(rawBody, signature);

  if (isStripeEnabled() && !event.userId) {
    const user = event.stripeCustomerId
      ? await User.findOne({ stripeCustomerId: event.stripeCustomerId })
      : null;
    if (!user && event.stripeSubscriptionId) {
      const subscription = await getStripe().subscriptions.retrieve(
        event.stripeSubscriptionId,
      );
      const metadataUserId = subscription.metadata.userId;
      if (!metadataUserId) {
        return { duplicate: false };
      }
      return applyBillingEvent({ ...event, userId: metadataUserId });
    }
    if (!user) {
      return { duplicate: false };
    }
    return applyBillingEvent({ ...event, userId: user._id.toString() });
  }

  if (!event.userId) {
    return { duplicate: false };
  }

  return applyBillingEvent(event);
};

const emitSignedEvent = async (
  event: BillingEvent,
): Promise<{ duplicate: boolean }> => {
  const signed = billingProvider.signEvent(event);
  return processBillingWebhook(signed.rawBody, signed.signature);
};

/**
 * Starts mock checkout for a paid plan, or cancels down to Free.
 *
 * @param userId - User id.
 * @param input - Target plan.
 * @returns Checkout session or the updated subscription.
 */
export const startCheckout = async (
  userId: string,
  input: CheckoutInput,
): Promise<
  | { kind: 'checkout'; checkoutId: string; plan: PaidPlanId; url?: string }
  | { kind: 'subscription'; subscription: SubscriptionView }
> => {
  const { planId, status } = await getUserPlanContext(userId);

  if (input.plan === 'free') {
    if (planId === 'free' && status !== 'past_due') {
      throw new AppError('You are already on the Free plan', 400);
    }

    if (isStripeEnabled()) {
      const user = await User.findById(userId);
      if (user?.stripeSubscriptionId) {
        await getStripe().subscriptions.cancel(user.stripeSubscriptionId);
      }
      await applyBillingEvent({
        id: `evt_cancel_${userId}_${Date.now()}`,
        type: 'subscription.canceled',
        userId,
        plan: 'free',
      });
    } else {
      await emitSignedEvent({
        id: `evt_cancel_${userId}_${Date.now()}`,
        type: 'subscription.canceled',
        userId,
        plan: 'free',
      });
    }

    return {
      kind: 'subscription',
      subscription: await getSubscription(userId),
    };
  }

  if (!isPaidPlan(input.plan)) {
    throw new AppError('Unknown plan', 400);
  }

  if (planId === input.plan && status === 'active') {
    throw new AppError('You are already on this plan', 400);
  }

  const checkout = await billingProvider.createCheckout({
    userId,
    plan: input.plan,
  });

  return {
    kind: 'checkout',
    checkoutId: checkout.checkoutId,
    plan: checkout.plan,
    url: checkout.url,
  };
};

/**
 * Returns the active billing provider name for the web client.
 *
 * @returns mock or stripe.
 */
export const getBillingProviderName = (): 'mock' | 'stripe' =>
  billingProvider.name;

/**
 * Loads a pending mock checkout owned by the current user.
 *
 * @param userId - User id.
 * @param checkoutId - Checkout session id.
 * @returns Checkout details for the fake pay page.
 */
export const getCheckout = async (
  userId: string,
  checkoutId: string,
): Promise<{
  checkoutId: string;
  plan: PaidPlanId;
  status: string;
  priceMonthlyUsd: number;
}> => {
  const checkout = await CheckoutSession.findById(checkoutId);
  if (!checkout || checkout.userId.toString() !== userId) {
    throw new AppError('Checkout session not found', 404);
  }

  return {
    checkoutId: checkout._id.toString(),
    plan: checkout.plan,
    status: checkout.status,
    priceMonthlyUsd: getPlan(checkout.plan).priceMonthlyUsd,
  };
};

/**
 * Completes a mock checkout with Pay or Fail, then syncs through the webhook path.
 *
 * @param userId - User id.
 * @param input - Checkout id and outcome.
 * @returns Updated subscription.
 */
export const completeMockCheckout = async (
  userId: string,
  input: MockCompleteInput,
): Promise<SubscriptionView> => {
  if (isStripeEnabled()) {
    throw new AppError('Mock checkout is disabled while Stripe is configured', 400);
  }

  const checkout = await CheckoutSession.findById(input.checkoutId);
  if (!checkout || checkout.userId.toString() !== userId) {
    throw new AppError('Checkout session not found', 404);
  }

  if (checkout.status !== 'pending') {
    throw new AppError('Checkout session is already closed', 400);
  }

  const { planId } = await getUserPlanContext(userId);
  const eventType =
    input.outcome === 'failed'
      ? 'payment.failed'
      : planId === 'free'
        ? 'payment.succeeded'
        : 'plan.changed';

  await emitSignedEvent({
    id: `evt_${checkout._id.toString()}_${input.outcome}`,
    type: eventType,
    userId,
    plan: checkout.plan,
    checkoutId: checkout._id.toString(),
  });

  return getSubscription(userId);
};

/**
 * Cancels the current paid subscription and returns the user to Free.
 *
 * @param userId - User id.
 * @returns Updated subscription.
 */
export const cancelSubscription = async (
  userId: string,
): Promise<SubscriptionView> => {
  const result = await startCheckout(userId, { plan: 'free' });
  if (result.kind !== 'subscription') {
    throw new AppError('Unable to cancel subscription', 500);
  }
  return result.subscription;
};
