import { Router, type Request } from 'express';
import { requireAuth } from '../middleware/require-auth.js';
import {
  createWebsiteSchema,
  updateScheduleSchema,
  updateWebsiteSchema,
  updateWebsiteStatusSchema,
} from '../schemas/website-schemas.js';
import {
  getAuditRun,
  listWebsiteAudits,
  startWebsiteAudit,
} from '../services/audit-service.js';
import {
  createWebsite,
  deleteWebsite,
  getWebsite,
  listWebsites,
  updateWebsite,
  updateWebsiteSchedule,
  updateWebsiteStatus,
} from '../services/website-service.js';
import type { AuthenticatedRequest } from '../types/auth.js';

/**
 * Website and audit routes. Mounted at `/websites` and `/audits`.
 */
export const websiteRouter = Router();
export const auditRouter = Router();

const getUserId = (req: Request): string =>
  (req as unknown as AuthenticatedRequest).user.sub;

websiteRouter.use(requireAuth);
auditRouter.use(requireAuth);

websiteRouter.get('/', async (req, res, next) => {
  try {
    const websites = await listWebsites(getUserId(req));
    res.json({ websites });
  } catch (error) {
    next(error);
  }
});

websiteRouter.post('/', async (req, res, next) => {
  try {
    const input = createWebsiteSchema.parse(req.body);
    const website = await createWebsite(
      getUserId(req),
      input.url,
      input.intervalMinutes,
    );
    res.status(201).json({ website });
  } catch (error) {
    next(error);
  }
});

websiteRouter.patch('/:id/schedule', async (req, res, next) => {
  try {
    const input = updateScheduleSchema.parse(req.body);
    const website = await updateWebsiteSchedule(
      getUserId(req),
      req.params.id,
      input.intervalMinutes,
    );
    res.json({ website });
  } catch (error) {
    next(error);
  }
});

websiteRouter.patch('/:id/status', async (req, res, next) => {
  try {
    const input = updateWebsiteStatusSchema.parse(req.body);
    const website = await updateWebsiteStatus(
      getUserId(req),
      req.params.id,
      input.status,
    );
    res.json({ website });
  } catch (error) {
    next(error);
  }
});

websiteRouter.patch('/:id', async (req, res, next) => {
  try {
    const input = updateWebsiteSchema.parse(req.body);
    const website = await updateWebsite(getUserId(req), req.params.id, input);
    res.json({ website });
  } catch (error) {
    next(error);
  }
});

websiteRouter.get('/:id', async (req, res, next) => {
  try {
    const website = await getWebsite(getUserId(req), req.params.id);
    res.json({ website });
  } catch (error) {
    next(error);
  }
});

websiteRouter.delete('/:id', async (req, res, next) => {
  try {
    await deleteWebsite(getUserId(req), req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

websiteRouter.post('/:id/audits', async (req, res, next) => {
  try {
    const audit = await startWebsiteAudit(getUserId(req), req.params.id);
    res.status(201).json({ audit });
  } catch (error) {
    next(error);
  }
});

websiteRouter.get('/:id/audits', async (req, res, next) => {
  try {
    const audits = await listWebsiteAudits(getUserId(req), req.params.id);
    res.json({ audits });
  } catch (error) {
    next(error);
  }
});

auditRouter.get('/:id', async (req, res, next) => {
  try {
    const audit = await getAuditRun(getUserId(req), req.params.id);
    res.json({ audit });
  } catch (error) {
    next(error);
  }
});
