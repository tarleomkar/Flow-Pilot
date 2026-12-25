import { Schema, model, type InferSchemaType, type Types } from 'mongoose';
import { BILLING_EVENT_TYPES } from '../billing/billing-provider.js';

const billingEventSchema = new Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
    },
    type: {
      type: String,
      enum: BILLING_EVENT_TYPES,
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    processedAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true },
);

export type BillingEventDocument = InferSchemaType<typeof billingEventSchema> & {
  _id: Types.ObjectId;
};

/**
 * Processed billing webhook. Unique `eventId` makes retries idempotent.
 */
export const BillingEventRecord = model('BillingEvent', billingEventSchema);
