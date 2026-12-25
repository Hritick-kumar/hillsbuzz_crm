import { Router } from 'express';
import { z } from 'zod';
import {
  listTickets,
  getTicketById,
  createTicket,
  updateTicket,
  addTicketComment,
  deleteTicket,
} from '../controllers/tickets.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('tickets', 'view'), listTickets);
router.get('/:id', requirePermission('tickets', 'view'), getTicketById);
router.post(
  '/',
  requirePermission('tickets', 'create'),
  validate({
    body: z.object({
      subject: z.string().min(3),
      description: z.string().min(5),
      client: z.string().min(1),
      project: z.string().optional(),
      category: z.enum(['Bug', 'Feature Request', 'Support', 'Billing', 'Server/Hosting', 'General']).optional(),
      priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
      assignedTo: z.string().optional(),
    }),
  }),
  createTicket
);
router.put('/:id', requirePermission('tickets', 'edit'), updateTicket);
router.post(
  '/:id/comments',
  requirePermission('tickets', 'edit'),
  validate({ body: z.object({ message: z.string().min(1), isInternal: z.boolean().optional() }) }),
  addTicketComment
);
router.delete('/:id', requirePermission('tickets', 'delete'), deleteTicket);

export default router;
