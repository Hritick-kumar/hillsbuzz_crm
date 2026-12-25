import { Router } from 'express';
import { z } from 'zod';
import {
  listQuotations,
  createQuotation,
  updateQuotation,
  deleteQuotation,
  downloadQuotationPDF,
  sendQuotationEmail,
  convertQuotation,
} from '../controllers/quotations.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('quotations', 'view'), listQuotations);
router.post(
  '/',
  requirePermission('quotations', 'create'),
  validate({
    body: z.object({
      client: z.string().min(1),
      deal: z.string().optional(),
      title: z.string().min(2),
      serviceDescription: z.string().optional(),
      taxType: z.enum(['INTRA_STATE', 'INTER_STATE', 'EXEMPT', 'ZERO_RATED', 'NON_GST']).optional(),
      validityDate: z.string().min(1),
      termsAndConditions: z.string().optional(),
      overallDiscountAmount: z.coerce.number().min(0).optional(),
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
  createQuotation
);
router.put('/:id', requirePermission('quotations', 'edit'), updateQuotation);
router.delete('/:id', requirePermission('quotations', 'delete'), deleteQuotation);
router.get('/:id/pdf', requirePermission('quotations', 'export'), downloadQuotationPDF);
router.post('/:id/send-email', requirePermission('quotations', 'edit'), sendQuotationEmail);
router.post('/:id/convert', requirePermission('quotations', 'edit'), convertQuotation);

export default router;
