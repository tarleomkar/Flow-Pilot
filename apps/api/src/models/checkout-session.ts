import { Schema, model, type InferSchemaType, type Types } from 'mongoose';
import { PAID_PLAN_IDS } from '../billing/plans.js';

export const CHECKOUT_STATUSES = ['pending', 'completed', 'failed'] as const;
export type CheckoutStatus = (typeof CHECKOUT_STATUSES)[number];

const checkoutSessionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    plan: {
      type: String,
      enum: PAID_PLAN_IDS,
      required: true,
    },
    status: {
      type: String,
      enum: CHECKOUT_STATUSES,
      default: 'pending',
      required: true,
    },
    provider: {
      type: String,
      default: 'mock',
      required: true,
    },
    stripeSessionId: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

export type CheckoutSessionDocument = InferSchemaType<
  typeof checkoutSessionSchema
> & {
  _id: Types.ObjectId;
};

/**
 * Mock checkout session waiting for a fake Pay or Fail action.
 */
export const CheckoutSession = model('CheckoutSession', checkoutSessionSchema);
