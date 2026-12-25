import { z } from 'zod';
import { planIdSchema } from '../billing/plans.js';

/**
 * Start checkout or switch to Free.
 */
export const checkoutSchema = z.object({
  plan: planIdSchema,
});

/**
 * Fake Pay or Fail action for a mock checkout.
 */
export const mockCompleteSchema = z.object({
  checkoutId: z.string().min(1),
  outcome: z.enum(['success', 'failed']),
});

/**
 * Requested audit schedule used by server-side plan checks.
 */
export const scheduleCheckSchema = z.object({
  intervalMinutes: z.number().int().positive(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type MockCompleteInput = z.infer<typeof mockCompleteSchema>;
export type ScheduleCheckInput = z.infer<typeof scheduleCheckSchema>;
