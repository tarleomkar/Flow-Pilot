import { RefreshToken } from '../models/refresh-token.js';
import { User } from '../models/user.js';
import { AppError } from '../utils/app-error.js';
import type { PublicUser } from './auth-service.js';
import {
  readSubscriptionStatus,
  readUserPlan,
} from './plan-limit-service.js';

/**
 * Lists all users for the admin panel.
 *
 * @returns Public user records.
 */
export const listUsers = async (): Promise<PublicUser[]> => {
  const users = await User.find().sort({ createdAt: -1 });

  return users.map((user) => ({
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    isDisabled: user.isDisabled,
    plan: readUserPlan(user),
    subscriptionStatus: readSubscriptionStatus(user),
  }));
};

/**
 * Disables an account and revokes its refresh tokens.
 *
 * @param userId - Target user id.
 * @param actorId - Admin performing the action.
 * @returns Updated public user.
 */
export const disableUser = async (
  userId: string,
  actorId: string,
): Promise<PublicUser> => {
  if (userId === actorId) {
    throw new AppError('You cannot disable your own account', 400);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.isDisabled = true;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { revokedAt: new Date() },
  );

  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    isDisabled: user.isDisabled,
    plan: readUserPlan(user),
    subscriptionStatus: readSubscriptionStatus(user),
  };
};
