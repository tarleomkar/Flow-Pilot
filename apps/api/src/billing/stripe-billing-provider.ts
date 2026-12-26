import { env } from '../config/env.js';
import { CheckoutSession } from '../models/checkout-session.js';
import { User } from '../models/user.js';
import { AppError } from '../utils/app-error.js';
import type {
  BillingEvent,
  BillingProvider,
  CheckoutSessionResult,
} from './billing-provider.js';
import { getPlan, type PaidPlanId } from './plans.js';
import { getStripe } from './stripe-client.js';
import { mapStripeEvent, type StripeWebhookEvent } from './stripe-events.js';

/**
 * Creates a Stripe Checkout subscription session and a local pending record.
 *
 * @param input - User and paid plan.
 * @returns Local checkout id and hosted Stripe URL.
 */
const createCheckout = async (input: {
  userId: string;
  plan: PaidPlanId;
}): Promise<CheckoutSessionResult> => {
  const user = await User.findById(input.userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const plan = getPlan(input.plan);
  const session = await CheckoutSession.create({
    userId: input.userId,
    plan: input.plan,
    status: 'pending',
    provider: 'stripe',
  });

  const stripe = getStripe();
  const checkout = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: user.stripeCustomerId ?? undefined,
    customer_email: user.stripeCustomerId ? undefined : user.email,
    client_reference_id: input.userId,
    success_url: `${env.CLIENT_ORIGIN}/billing?checkout=success`,
    cancel_url: `${env.CLIENT_ORIGIN}/billing?checkout=cancel`,
    metadata: {
      userId: input.userId,
      plan: input.plan,
      checkoutId: session._id.toString(),
    },
    subscription_data: {
      metadata: {
        userId: input.userId,
        plan: input.plan,
      },
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: plan.priceMonthlyUsd * 100,
          recurring: { interval: 'month' },
          product_data: {
            name: `FlowPilot ${plan.name}`,
          },
        },
      },
    ],
  });

  if (!checkout.url) {
    throw new AppError('Stripe did not return a checkout URL', 502);
  }

  session.stripeSessionId = checkout.id;
  await session.save();

  return {
    checkoutId: session._id.toString(),
    plan: input.plan,
    url: checkout.url,
  };
};

/**
 * Stripe webhooks are verified with the Stripe SDK, not the mock signer.
 *
 * @returns Never used for Stripe.
 */
const signEvent = (): { rawBody: string; signature: string } => {
  throw new AppError('Stripe events are signed by Stripe', 500);
};

/**
 * Verifies a Stripe webhook and maps it to a FlowPilot billing event.
 *
 * @param rawBody - Exact request body.
 * @param signature - `stripe-signature` header.
 * @returns Mapped billing event.
 */
const parseWebhook = (
  rawBody: string,
  signature: string | undefined,
): BillingEvent => {
  if (!signature || !env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError('Invalid billing webhook signature', 401);
  }

  let event: StripeWebhookEvent;
  try {
    event = getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    ) as unknown as StripeWebhookEvent;
  } catch {
    throw new AppError('Invalid billing webhook signature', 401);
  }

  const mapped = mapStripeEvent(event);
  if (!mapped) {
    return {
      id: event.id,
      type: 'payment.succeeded',
      userId: '',
    };
  }

  return mapped;
};

/**
 * Stripe test-mode billing provider.
 */
export const stripeBillingProvider: BillingProvider = {
  name: 'stripe',
  createCheckout,
  signEvent,
  parseWebhook,
};
