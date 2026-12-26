import { Router, type Request } from 'express';
import { requireAuth } from '../middleware/require-auth.js';
import {
  checkoutSchema,
  mockCompleteSchema,
  scheduleCheckSchema,
} from '../schemas/billing-schemas.js';
import {
  cancelSubscription,
  completeMockCheckout,
  getBillingProviderName,
  getCheckout,
  getPlanCatalog,
  getSubscription,
  processBillingWebhook,
  startCheckout,
} from '../services/billing-service.js';
import {
  assertCanAddWebsite,
  assertScheduleAllowed,
} from '../services/plan-limit-service.js';
import type { AuthenticatedRequest } from '../types/auth.js';
import { AppError } from '../utils/app-error.js';

/**
 * Billing routes. Mounted at `/billing`.
 */
export const billingRouter = Router();

const getUserId = (req: Request): string =>
  (req as unknown as AuthenticatedRequest).user.sub;

billingRouter.get('/plans', (_req, res) => {
  res.json({ plans: getPlanCatalog() });
});

billingRouter.get('/provider', (_req, res) => {
  res.json({ provider: getBillingProviderName() });
});

billingRouter.post('/webhook', async (req, res, next) => {
  try {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : '';

    if (!rawBody) {
      throw new AppError('Webhook body is required', 400);
    }

    const signatureHeader =
      req.header('stripe-signature') ?? req.header('x-flowpilot-signature');
    const result = await processBillingWebhook(rawBody, signatureHeader);
    res.json({ received: true, duplicate: result.duplicate });
  } catch (error) {
    next(error);
  }
});

billingRouter.use(requireAuth);

billingRouter.get('/subscription', async (req, res, next) => {
  try {
    const subscription = await getSubscription(getUserId(req));
    res.json({ subscription });
  } catch (error) {
    next(error);
  }
});

billingRouter.post('/checkout', async (req, res, next) => {
  try {
    const input = checkoutSchema.parse(req.body);
    const result = await startCheckout(getUserId(req), input);
    res.status(result.kind === 'checkout' ? 201 : 200).json(result);
  } catch (error) {
    next(error);
  }
});

billingRouter.get('/checkout/:id', async (req, res, next) => {
  try {
    const checkout = await getCheckout(getUserId(req), req.params.id);
    res.json({ checkout });
  } catch (error) {
    next(error);
  }
});

billingRouter.post('/mock/complete', async (req, res, next) => {
  try {
    const input = mockCompleteSchema.parse(req.body);
    const subscription = await completeMockCheckout(getUserId(req), input);
    res.json({ subscription });
  } catch (error) {
    next(error);
  }
});

billingRouter.post('/cancel', async (req, res, next) => {
  try {
    const subscription = await cancelSubscription(getUserId(req));
    res.json({ subscription });
  } catch (error) {
    next(error);
  }
});

billingRouter.post('/limits/website', async (req, res, next) => {
  try {
    await assertCanAddWebsite(getUserId(req));
    res.json({ allowed: true });
  } catch (error) {
    next(error);
  }
});

billingRouter.post('/limits/schedule', async (req, res, next) => {
  try {
    const input = scheduleCheckSchema.parse(req.body);
    await assertScheduleAllowed(getUserId(req), input.intervalMinutes);
    res.json({ allowed: true });
  } catch (error) {
    next(error);
  }
});
