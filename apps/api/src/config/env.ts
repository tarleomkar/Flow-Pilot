import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

loadEnv();

/**
 * Placeholder values used only by `node --test`.
 *
 * GitHub Actions has no `apps/api/.env`, and unit tests must not need Atlas
 * credentials. Existing values from the real environment are left unchanged.
 */
const applyTestEnvDefaults = (): void => {
  if (!process.env.NODE_TEST_CONTEXT) {
    return;
  }

  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/flowpilot-test';
  process.env.JWT_ACCESS_SECRET ??= 'test-jwt-access-secret-at-least-32-chars';
  process.env.BILLING_WEBHOOK_SECRET ??=
    'test-billing-webhook-secret-at-least-32';
};

applyTestEnvDefaults();

/**
 * Runtime environment for the Express API.
 */
const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:3000'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  BILLING_WEBHOOK_SECRET: z
    .string()
    .min(32, 'BILLING_WEBHOOK_SECRET must be at least 32 characters')
    .default('dev-billing-webhook-secret-at-least-32'),
  ADMIN_EMAIL: z.email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  GEMINI_API_KEY: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  STRIPE_SECRET_KEY: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  STRIPE_PUBLISHABLE_KEY: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  STRIPE_WEBHOOK_SECRET: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
});

/**
 * Returns whether Stripe Checkout and webhooks are fully configured.
 *
 * @returns True when the secret key and webhook secret are present.
 */
export const isStripeEnabled = (): boolean =>
  Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);

export type Env = z.infer<typeof envSchema>;

/**
 * Parsed and validated process environment.
 *
 * @throws {ZodError} When required variables are missing or invalid.
 */
export const env: Env = envSchema.parse(process.env);
