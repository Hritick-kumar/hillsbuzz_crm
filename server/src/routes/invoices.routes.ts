import { Router } from 'express';
import { z } from 'zod';
import {
  listInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  downloadInvoicePDF,
  sendInvoiceEmail,
} from '../controllers/invoices.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('invoices', 'view'), listInvoices);
router.get('/:id', requirePermission('invoices', 'view'), getInvoiceById);
router.post(
  '/',
  requirePermission('invoices', 'create'),
  validate({
    body: z.object({
      client: z.string().min(1),
      project: z.string().optional(),
      invoiceType: z
        .enum(['Tax Invoice', 'Commercial Invoice', 'Proforma Invoice', 'Credit Note', 'Debit Note'])
        .optional(),
      invoiceDate: z.string().optional(),
      dueDate: z.string().min(1),
      placeOfSupply: z.string().optional(),
      taxType: z.enum(['INTRA_STATE', 'INTER_STATE', 'EXEMPT', 'ZERO_RATED', 'NON_GST']).optional(),
      overallDiscountAmount: z.coerce.number().min(0).optional(),
      isRecurring: z.boolean().optional(),
      recurringFrequency: z.enum(['Monthly', 'Quarterly', 'Yearly']).optional(),
      termsAndConditions: z.string().optional(),
      notes: z.string().optional(),
      items: z
        .array(
          z.object({
            description: z.string().min(1),
            hsnSac: z.string().optional(),
            quantity: z.coerce.number().min(0.01),
            unitPrice: z.coerce.number().min(0),
            discountPercent: z.coerce.number().min(0).max(100).optional(),
            gstRate: z.coerce.number().min(0).max(28).optional(),
          })
        )
        .min(1),
    }),
  }),
  createInvoice
);
router.put('/:id', requirePermission('invoices', 'edit'), updateInvoice);
router.delete('/:id', requirePermission('invoices', 'delete'), deleteInvoice);
router.get('/:id/pdf', requirePermission('invoices', 'export'), downloadInvoicePDF);
router.post('/:id/send-email', requirePermission('invoices', 'edit'), sendInvoiceEmail);

export default router;
