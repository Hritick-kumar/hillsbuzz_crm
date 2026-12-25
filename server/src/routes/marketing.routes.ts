import { Router } from 'express';
import { z } from 'zod';
import {
  listCampaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
} from '../controllers/marketing.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('marketing', 'view'), listCampaigns);
router.post(
  '/',
  requirePermission('marketing', 'create'),
  validate({
    body: z.object({
      name: z.string().min(2),
      channel: z.string().min(2),
      targetAudience: z.string().optional(),
      budget: z.coerce.number().min(0),
      actualSpend: z.coerce.number().min(0).optional(),
      startDate: z.string().min(1),
      endDate: z.string().optional(),
      status: z.enum(['Planned', 'Active', 'Paused', 'Completed']).optional(),
      notes: z.string().optional(),
    }),
  }),
  createCampaign
);
router.put('/:id', requirePermission('marketing', 'edit'), updateCampaign);
router.delete('/:id', requirePermission('marketing', 'delete'), deleteCampaign);

export default router;
