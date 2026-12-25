import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from 'mongoose';

export const AUDIT_JOB_STATUSES = [
  'queued',
  'running',
  'retrying',
  'completed',
  'failed',
] as const;
export type AuditJobStatus = (typeof AUDIT_JOB_STATUSES)[number];

export const AUDIT_TRIGGERS = ['initial', 'manual', 'scheduled'] as const;
export type AuditTrigger = (typeof AUDIT_TRIGGERS)[number];

const auditJobSchema = new Schema(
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
    runKey: {
      type: String,
      required: true,
      unique: true,
    },
    trigger: {
      type: String,
      enum: AUDIT_TRIGGERS,
      required: true,
    },
    status: {
      type: String,
      enum: AUDIT_JOB_STATUSES,
      default: 'queued',
      required: true,
      index: true,
    },
    priority: {
      type: Number,
      required: true,
      default: 0,
    },
    attempts: {
      type: Number,
      required: true,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      required: true,
      default: 3,
    },
    nextAttemptAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
    auditRunId: {
      type: Schema.Types.ObjectId,
      ref: 'AuditRun',
      default: null,
    },
  },
  { timestamps: true },
);

auditJobSchema.index({ status: 1, nextAttemptAt: 1, priority: -1 });

export type AuditJobDocument = HydratedDocument<
  InferSchemaType<typeof auditJobSchema>
> & {
  createdAt: Date;
};

/**
 * Durable audit job. `runKey` makes crash recovery idempotent.
 */
export const AuditJob = model('AuditJob', auditJobSchema);
