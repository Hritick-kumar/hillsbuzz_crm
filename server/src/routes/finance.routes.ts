import { Router } from 'express';
import { z } from 'zod';
import {
  listPayments,
  recordPayment,
  listExpenses,
  createExpense,
  approveRejectExpense,
  deleteExpense,
  listReimbursements,
  createReimbursement,
  decideReimbursement,
  getFinanceSummary,
} from '../controllers/finance.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/summary', requirePermission('finance', 'view'), getFinanceSummary);

// Payments
router.get('/payments', requirePermission('finance', 'view'), listPayments);
router.post(
  '/payments',
  requirePermission('finance', 'create'),
  validate({
    body: z.object({
      amount: z.coerce.number().min(0.01),
      paymentMethod: z.enum(['Bank Transfer', 'UPI', 'Cash', 'Payment Gateway', 'Other']).optional(),
      incomeType: z.enum(['Client Payment', 'Project Payment', 'Advance Payment', 'Other Income']).optional(),
      client: z.string().optional(),
      project: z.string().optional(),
      invoice: z.string().optional(),
      paymentDate: z.string().optional(),
      referenceNumber: z.string().optional(),
      notes: z.string().optional(),
    }),
  }),
  recordPayment
);

// Expenses
router.get('/expenses', requirePermission('expenses', 'view'), listExpenses);
router.post(
  '/expenses',
  requirePermission('expenses', 'create'),
  validate({
    body: z.object({
      title: z.string().min(2),
      category: z.string().min(2),
      amount: z.coerce.number().min(0.01),
      expenseDate: z.string().optional(),
      paidByType: z.enum(['Company', 'Director']).optional(),
      paidByName: z.string().optional(),
      paymentMethod: z.enum(['Bank Transfer', 'UPI', 'Cash', 'Payment Gateway', 'Other']).optional(),
      vendor: z.string().optional(),
      project: z.string().optional(),
      notes: z.string().optional(),
    }),
  }),
  createExpense
);
router.patch(
  '/expenses/:id/decision',
  requirePermission('expenses', 'approve'),
  validate({ body: z.object({ status: z.enum(['Approved', 'Rejected']) }) }),
  approveRejectExpense
);
router.delete('/expenses/:id', requirePermission('expenses', 'delete'), deleteExpense);

// Reimbursements
router.get('/reimbursements', requirePermission('expenses', 'view'), listReimbursements);
router.post('/reimbursements', requirePermission('expenses', 'create'), createReimbursement);
router.patch('/reimbursements/:id/decision', requirePermission('expenses', 'approve'), decideReimbursement);

export default router;
