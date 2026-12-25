import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

export const AUDIT_STATUSES = ['running', 'completed', 'failed'] as const;
export type AuditStatus = (typeof AUDIT_STATUSES)[number];

const auditRunSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    websiteId: {
      type: Schema.Types.ObjectId,
      ref: 'Website',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: AUDIT_STATUSES,
      default: 'running',
      required: true,
    },
    failureReason: {
      type: String,
      default: null,
    },
    report: {
      type: Schema.Types.Mixed,
      default: null,
    },
    startedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    finishedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

auditRunSchema.index({ websiteId: 1, createdAt: -1 });

export type AuditRunDocument = InferSchemaType<typeof auditRunSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

/**
 * One website audit run. Failed crawls store a reason and never throw out of the job.
 */
export const AuditRun = model('AuditRun', auditRunSchema);
