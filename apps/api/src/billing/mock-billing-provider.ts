import { z } from 'zod';
import { env } from '../config/env.js';
import { CheckoutSession } from '../models/checkout-session.js';
import { AppError } from '../utils/app-error.js';
import {
  BILLING_EVENT_TYPES,
  type BillingEvent,
  type BillingProvider,
  type CheckoutSessionResult,
} from './billing-provider.js';
import { planIdSchema, type PaidPlanId } from './plans.js';
import {
  signWebhookPayload,
  verifyWebhookSignature,
} from './webhook-signature.js';

const billingEventSchema = z.object({
  id: z.string().min(1),
  type: z.enum(BILLING_EVENT_TYPES),
  userId: z.string().min(1),
  plan: planIdSchema.optional(),
  checkoutId: z.string().min(1).optional(),
});

/**
 * Creates a pending mock checkout session.
 *
 * @param input - User and paid plan.
 * @returns Checkout id for the fake pay page.
 */
const createCheckout = async (input: {
  userId: string;
  plan: PaidPlanId;
}): Promise<CheckoutSessionResult> => {
  const session = await CheckoutSession.create({
    userId: input.userId,
    plan: input.plan,
    status: 'pending',
    provider: 'mock',
  });

  return {
    checkoutId: session._id.toString(),
    plan: input.plan,
  };
};

/**
 * Serializes and signs a billing event the same way a gateway webhook would.
 *
 * @param event - Normalized billing event.
 * @returns Raw body and signature header.
 */
const signEvent = (
  event: BillingEvent,
): {
  rawBody: string;
  signature: string;
} => {
  const rawBody = JSON.stringify(event);
  return {
    rawBody,
    signature: signWebhookPayload(rawBody, env.BILLING_WEBHOOK_SECRET),
  };
};

/**
 * Verifies the mock webhook signature and parses the event body.
 *
 * @param rawBody - Exact JSON body.
 * @param signature - `x-flowpilot-signature` header.
 * @returns Parsed billing event.
 */
const parseWebhook = (
  rawBody: string,
  signature: string | undefined,
): BillingEvent => {
  if (
    !verifyWebhookSignature(rawBody, signature, env.BILLING_WEBHOOK_SECRET)
  ) {
    throw new AppError('Invalid billing webhook signature', 401);
  }

  return billingEventSchema.parse(JSON.parse(rawBody) as unknown);
};

/**
 * Mock billing provider used until a real test-mode gateway is added.
 */
export const mockBillingProvider: BillingProvider = {
  name: 'mock',
  createCheckout,
  signEvent,
  parseWebhook,
};
