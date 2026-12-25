import { Router } from 'express';
import { requireAdmin } from '../middleware/require-admin.js';
import { requireAuth } from '../middleware/require-auth.js';
import { disableUser, listUsers } from '../services/admin-service.js';
import type { AuthenticatedRequest } from '../types/auth.js';

/**
 * Admin routes. Mounted at `/admin`.
 */
export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/users', async (_req, res, next) => {
  try {
    const users = await listUsers();
    res.json({ users });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch('/users/:id/disable', async (req, res, next) => {
  try {
    const user = await disableUser(
      req.params.id,
      (req as unknown as AuthenticatedRequest).user.sub,
    );
    res.json({ user });
  } catch (error) {
    next(error);
  }
});
