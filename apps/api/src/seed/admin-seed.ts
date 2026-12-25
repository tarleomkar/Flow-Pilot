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
    if (existing.role !== 'admin') {
      existing.role = 'admin';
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
