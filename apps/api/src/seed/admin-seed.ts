import { env } from '../config/env.js';
import { User } from '../models/user.js';
import { hashPassword } from '../utils/password.js';

/**
 * Creates the bootstrap admin account when env credentials are present.
 */
export const seedAdminUser = async (): Promise<void> => {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    return;
  }

  const existing = await User.findOne({ email: env.ADMIN_EMAIL });
  if (existing) {
    let shouldSave = false;
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      shouldSave = true;
    }
    if (!existing.plan) {
      existing.plan = 'free';
      shouldSave = true;
    }
    if (!existing.subscriptionStatus) {
      existing.subscriptionStatus = 'active';
      shouldSave = true;
    }
    if (shouldSave) {
      await existing.save();
    }
    return;
  }

  await User.create({
    email: env.ADMIN_EMAIL,
    passwordHash: await hashPassword(env.ADMIN_PASSWORD),
    role: 'admin',
  });

  console.log(`Seeded admin user ${env.ADMIN_EMAIL}`);
};
