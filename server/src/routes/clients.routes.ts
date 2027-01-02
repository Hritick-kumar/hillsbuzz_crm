import { protectLifecycle } from '../middleware/protectLifecycle';
import { Router } from 'express';
import { z } from 'zod';
import {
  listClients,
  restoreClient,
  getClientProfile,
  createClient,
  updateClient,
  deleteClient,
  addContact,
  updateContact,
  deleteContact,
} from '../controllers/clients.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/trash', requirePermission('clients', 'view'), requirePermission('clients', 'delete'), listClients);
router.post('/:id/restore', requirePermission('clients', 'delete'), restoreClient);
router.get('/', requirePermission('clients', 'view'), listClients);
router.get('/:id', requirePermission('clients', 'view'), getClientProfile);
router.post(
  '/',
  requirePermission('clients', 'create'),
  validate({
    body: z.object({
      name: z.string().min(2),
      primaryContactName: z.string().min(2),
      email: z.string().email(),
      phone: z.string().min(6),
      whatsapp: z.string().optional(),
      registrationDetails: z.string().optional(),
      billingAddress: z
        .object({
          line1: z.string().optional(),
          city: z.string().optional(),
          state: z.string().optional(),
          pincode: z.string().optional(),
          country: z.string().default('India'),
        })
        .optional(),
      country: z.string().optional(),
      gstin: z.string().optional(),
      pan: z.string().optional(),
      website: z.string().optional(),
      industry: z.string().optional(),
      clientType: z.string().optional(),
      accountManager: z.string().optional(),
      status: z.string().optional(),
      internalNotes: z.string().optional(),
    }),
  }),
  createClient
);
router.put('/:id', protectLifecycle, requirePermission('clients', 'edit'), updateClient);
router.delete('/:id', requirePermission('clients', 'delete'), deleteClient);

router.post(
  '/:id/contacts',
  requirePermission('clients', 'edit'),
  validate({
    body: z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().min(6),
      designation: z.string().optional(),
      whatsapp: z.string().optional(),
      isPrimary: z.boolean().optional(),
      notes: z.string().optional(),
    }),
  }),
  addContact
);
router.put('/:id/contacts/:contactId', requirePermission('clients', 'edit'), updateContact);
router.delete('/:id/contacts/:contactId', requirePermission('clients', 'edit'), deleteContact);

export default router;
