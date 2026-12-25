import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from 'mongoose';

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
    scheduleMinutes: {
      type: Number,
      default: 24 * 60,
      required: true,
    },
    nextRunAt: {
      type: Date,
      default: null,
    },
    auditLockedUntil: {
      type: Date,
      default: null,
    },
    auditLockKey: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

websiteSchema.index({ status: 1, nextRunAt: 1 });

websiteSchema.index({ userId: 1, url: 1 }, { unique: true });

export type WebsiteDocument = HydratedDocument<
  InferSchemaType<typeof websiteSchema>
> & {
  createdAt: Date;
};

/**
 * Customer website. Billing downgrades pause sites over the plan quota.
 */
export const Website = model('Website', websiteSchema);
