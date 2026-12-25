import {
  canAddWebsite,
  getEffectivePlanId,
  isScheduleAllowed,
  splitWebsitesByQuota,
} from '../billing/plan-limits.js';
import { getPlan, type PlanId } from '../billing/plans.js';
import { User, type UserDocument } from '../models/user.js';
import { Website } from '../models/website.js';
import { AppError } from '../utils/app-error.js';

export const SUBSCRIPTION_STATUSES = ['active', 'past_due', 'canceled'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/**
 * Reads a stored plan, defaulting legacy users to Free.
 *
 * @param user - User document.
 * @returns Plan id.
 */
export const readUserPlan = (user: UserDocument): PlanId =>
  user.plan ?? 'free';

/**
 * Reads subscription status, defaulting legacy users to active.
 *
 * @param user - User document.
 * @returns Subscription status.
 */
export const readSubscriptionStatus = (
  user: UserDocument,
): SubscriptionStatus => user.subscriptionStatus ?? 'active';

/**
 * Loads a user and the plan limits that currently apply.
 *
 * @param userId - User id.
 * @returns User document and effective plan.
 */
export const getUserPlanContext = async (
  userId: string,
): Promise<{
  user: UserDocument;
  planId: PlanId;
  status: SubscriptionStatus;
  effectivePlanId: PlanId;
}> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (!user.plan || !user.subscriptionStatus) {
    user.plan = readUserPlan(user);
    user.subscriptionStatus = readSubscriptionStatus(user);
    await user.save();
  }

  const planId = readUserPlan(user);
  const status = readSubscriptionStatus(user);

  return {
    user,
    planId,
    status,
    effectivePlanId: getEffectivePlanId(planId, status),
  };
};

/**
 * Rejects adding a website when the plan quota is full.
 *
 * @param userId - User id.
 */
export const assertCanAddWebsite = async (userId: string): Promise<void> => {
  const { effectivePlanId } = await getUserPlanContext(userId);
  const activeWebsiteCount = await Website.countDocuments({
    userId,
    status: 'active',
  });

  if (!canAddWebsite(effectivePlanId, activeWebsiteCount)) {
    const limit = getPlan(effectivePlanId).websiteLimit;
    throw new AppError(
      `Your ${getPlan(effectivePlanId).name} plan allows ${limit} website${limit === 1 ? '' : 's'}`,
      403,
    );
  }
};

/**
 * Rejects a schedule that is shorter than the plan minimum.
 *
 * @param userId - User id.
 * @param intervalMinutes - Requested interval.
 */
export const assertScheduleAllowed = async (
  userId: string,
  intervalMinutes: number,
): Promise<void> => {
  const { effectivePlanId } = await getUserPlanContext(userId);

  if (!isScheduleAllowed(effectivePlanId, intervalMinutes)) {
    throw new AppError(
      `Your ${getPlan(effectivePlanId).name} plan cannot run audits every ${intervalMinutes} minutes`,
      403,
    );
  }
};

/**
 * Pauses websites over quota and reactivates the oldest sites that fit.
 *
 * @param userId - User id.
 * @param planId - Plan whose quota should apply.
 */
export const applyWebsiteQuota = async (
  userId: string,
  planId: PlanId,
): Promise<void> => {
  const websites = await Website.find({ userId }).sort({ createdAt: 1 });
  const split = splitWebsitesByQuota(
    websites.map((website) => ({
      id: website._id.toString(),
      createdAt: website.createdAt,
    })),
    planId,
  );

  await Promise.all([
    split.keepIds.length > 0
      ? Website.updateMany(
          { _id: { $in: split.keepIds } },
          { status: 'active' },
        )
      : Promise.resolve(),
    split.pauseIds.length > 0
      ? Website.updateMany(
          { _id: { $in: split.pauseIds } },
          { status: 'paused' },
        )
      : Promise.resolve(),
  ]);
};
