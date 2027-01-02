import { protectLifecycle } from '../middleware/protectLifecycle';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  listLeads,
  restoreLead,
  getLeadById,
  createLead,
  updateLead,
  deleteLead,
  addLeadNote,
  bulkAssignLeads,
  convertLead,
  revertLead,
  getLeadAnalytics,
  exportLeads,
  parseImportLeads,
  importLeads,
  getWhatsAppStatus,
  getLeadWhatsAppMessages,
  sendLeadWhatsApp,
} from '../controllers/leads.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const router = Router();
router.use(authenticate);

router.get('/analytics', requirePermission('leads', 'view'), getLeadAnalytics);
router.get('/whatsapp-status', requirePermission('leads', 'view'), getWhatsAppStatus);
router.get('/export', requirePermission('leads', 'export'), exportLeads);
router.post('/parse-import', requirePermission('leads', 'create'), upload.single('file'), parseImportLeads);
router.post('/import', requirePermission('leads', 'create'), upload.single('file'), importLeads);
router.post(
  '/bulk-assign',
  requirePermission('leads', 'edit'),
  validate({
    body: z.object({
      leadIds: z.array(z.string()).min(1),
      assignedTo: z.string().min(1),
    }),
  }),
  bulkAssignLeads
);

router.get('/trash', requirePermission('leads', 'view'), requirePermission('leads', 'delete'), listLeads);
router.post('/:id/restore', requirePermission('leads', 'delete'), restoreLead);
router.get('/', requirePermission('leads', 'view'), listLeads);
router.get('/:id', requirePermission('leads', 'view'), getLeadById);
router.post(
  '/',
  requirePermission('leads', 'create'),
  validate({
    body: z.object({
      personName: z.string().min(2),
      phone: z.string().min(6),
      requiredService: z.string().min(2),
      companyName: z.string().optional(),
      email: z.string().email().optional().or(z.literal('')),
      whatsapp: z.string().optional(),
      country: z.string().optional(),
      city: z.string().optional(),
      website: z.string().optional(),
      industry: z.string().optional(),
      estimatedBudget: z.coerce.number().min(0).optional(),
      source: z.string().optional(),
      campaign: z.string().optional(),
      assignedTo: z.string().optional(),
      priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
      status: z.string().optional(),
      expectedClosingDate: z.string().optional(),
      nextFollowUpDate: z.string().optional(),
      allowDuplicate: z.boolean().optional(),
    }),
  }),
  createLead
);
router.put('/:id', protectLifecycle, requirePermission('leads', 'edit'), updateLead);
router.delete('/:id', requirePermission('leads', 'delete'), deleteLead);
router.post(
  '/:id/notes',
  requirePermission('leads', 'edit'),
  validate({ body: z.object({ content: z.string().min(1) }) }),
  addLeadNote
);
router.post('/:id/revert', requirePermission('leads', 'edit'),
  requirePermission('clients', 'delete'), requirePermission('deals', 'delete'), revertLead);
router.post('/:id/convert', requirePermission('leads', 'edit'), convertLead);
router.get('/:id/whatsapp-messages', requirePermission('leads', 'view'), getLeadWhatsAppMessages);
router.post(
  '/:id/send-whatsapp',
  requirePermission('leads', 'edit'),
  validate({
    body: z.object({
      mode: z.enum(['template', 'text']).default('template'),
      templateName: z.string().optional(),
      languageCode: z.string().optional(),
      bodyParams: z.array(z.string()).optional(),
      textBody: z.string().optional(),
    }),
  }),
  sendLeadWhatsApp
);

export default router;
