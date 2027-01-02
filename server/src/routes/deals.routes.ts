import { protectLifecycle } from '../middleware/protectLifecycle';
import { Router } from 'express';
import { z } from 'zod';
import {
  listDeals,
  restoreDeal,
  createDeal,
  updateDeal,
  deleteDeal,
  getSalesForecast,
  convertDealToProject,
} from '../controllers/deals.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/forecast', requirePermission('deals', 'view'), getSalesForecast);
router.get('/trash', requirePermission('deals', 'view'), requirePermission('deals', 'delete'), listDeals);
router.post('/:id/restore', requirePermission('deals', 'delete'), restoreDeal);
router.get('/', requirePermission('deals', 'view'), listDeals);
router.post(
  '/',
  requirePermission('deals', 'create'),
  validate({
    body: z.object({
      title: z.string().min(2),
      value: z.coerce.number().min(0),
      serviceCategory: z.string().min(2),
      client: z.string().optional(),
      lead: z.string().optional(),
      expectedClosingDate: z.string().optional(),
      assignedTo: z.string().optional(),
      probability: z.coerce.number().min(0).max(100).optional(),
      stage: z.string().optional(),
      competitorInfo: z.string().optional(),
      internalNotes: z.string().optional(),
    }),
  }),
  createDeal
);
router.put('/:id', protectLifecycle, requirePermission('deals', 'edit'), updateDeal);
router.delete('/:id', requirePermission('deals', 'delete'), deleteDeal);
router.post('/:id/convert-to-project', requirePermission('deals', 'edit'), convertDealToProject);

export default router;
