import Stripe from 'stripe';
import { env, isStripeEnabled } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

let stripeClient: Stripe | null = null;

/**
 * Returns the Stripe SDK client for test or live keys.
 *
 * @returns Configured Stripe client.
 */
export const getStripe = (): Stripe => {
  if (!isStripeEnabled() || !env.STRIPE_SECRET_KEY) {
    throw new AppError('Stripe is not configured', 503);
  }

  stripeClient ??= new Stripe(env.STRIPE_SECRET_KEY);
  return stripeClient;
};
