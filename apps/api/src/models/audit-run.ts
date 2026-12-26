import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from 'mongoose';

export const AUDIT_STATUSES = [
  'queued',
  'running',
  'completed',
  'failed',
] as const;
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
      default: 'queued',
      required: true,
    },
    runKey: {
      type: String,
      default: null,
    },
    trigger: {
      type: String,
      enum: ['initial', 'manual', 'scheduled'],
      default: 'manual',
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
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
    suggestions: {
      type: Schema.Types.Mixed,
      default: null,
    },
    suggestionError: {
      type: String,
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
auditRunSchema.index(
  { runKey: 1 },
  { unique: true, partialFilterExpression: { runKey: { $type: 'string' } } },
);

export type AuditRunDocument = HydratedDocument<
  InferSchemaType<typeof auditRunSchema>
> & {
  createdAt: Date;
};

/**
 * One website audit run. Failed crawls store a reason and never throw out of the job.
 */
export const AuditRun = model('AuditRun', auditRunSchema);
