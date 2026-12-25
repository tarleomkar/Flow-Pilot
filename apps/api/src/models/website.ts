import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

export const WEBSITE_STATUSES = ['active', 'paused'] as const;
export type WebsiteStatus = (typeof WEBSITE_STATUSES)[number];

const websiteSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    hostname: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: WEBSITE_STATUSES,
      default: 'active',
      required: true,
    },
  },
  { timestamps: true },
);

websiteSchema.index({ userId: 1, url: 1 }, { unique: true });

export type WebsiteDocument = InferSchemaType<typeof websiteSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

/**
 * Customer website. Billing downgrades pause sites over the plan quota.
 */
export const Website = model('Website', websiteSchema);
