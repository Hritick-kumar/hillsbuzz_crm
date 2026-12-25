import { Request, Response } from 'express';
import { Payment } from '../models/Payment';
import { Expense } from '../models/Expense';
import { Reimbursement } from '../models/Reimbursement';
import { Invoice } from '../models/Invoice';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { logAudit } from '../services/audit.service';

// --- PAYMENTS / INCOME ---
export const listPayments = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const filter: Record<string, unknown> = { isDeleted: false };
  if (req.query.client) filter.client = req.query.client;
  if (req.query.paymentMethod) filter.paymentMethod = req.query.paymentMethod;

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('client', 'clientId name')
      .populate('project', 'projectId name')
      .populate('invoice', 'invoiceNumber grandTotal')
      .sort({ paymentDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  return sendSuccess(res, payments, 'Payments retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const recordPayment = asyncHandler(async (req: Request, res: Response) => {
  const { invoice: invoiceId, amount, ...rest } = req.body;
  const receiptNumber = await getNextSequence('payment', 'HB-RCP-');

  let client = rest.client;
  let project = rest.project;

  if (invoiceId) {
    const inv = await Invoice.findOne({ _id: invoiceId, isDeleted: false });
    if (!inv) throw ApiError.notFound('Invoice not found');
    if (Number(amount) > inv.outstandingAmount + 0.01) {
      throw ApiError.badRequest(`Payment amount exceeds outstanding invoice balance (${inv.outstandingAmount})`);
    }
    client = client || inv.client;
    project = project || inv.project;

    inv.amountPaid = Math.round((inv.amountPaid + Number(amount)) * 100) / 100;
    inv.outstandingAmount = Math.max(0, Math.round((inv.grandTotal - inv.amountPaid) * 100) / 100);
    inv.status = inv.outstandingAmount <= 0 ? 'Paid' : 'Partially Paid';
    await inv.save();
  }

  const payment = await Payment.create({
    ...rest,
    receiptNumber,
    invoice: invoiceId || undefined,
    client: client || undefined,
    project: project || undefined,
    amount: Number(amount),
    recordedBy: req.user?._id,
  });

  await logAudit({
    req,
    action: 'RECORD_PAYMENT',
    module: 'finance',
    targetId: String(payment._id),
    details: { amount, invoiceId },
  });

  const populated = await Payment.findById(payment._id)
    .populate('client', 'clientId name')
    .populate('invoice', 'invoiceNumber');
  return sendSuccess(res, populated, 'Payment recorded successfully', 201);
});

// --- EXPENSES ---
export const listExpenses = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const filter: Record<string, unknown> = { isDeleted: false };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.paidByType) filter.paidByType = req.query.paidByType;
  if (req.query.status) filter.status = req.query.status;

  const [expenses, total] = await Promise.all([
    Expense.find(filter)
      .populate('project', 'projectId name')
      .populate('approvedBy', 'name')
      .sort({ expenseDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Expense.countDocuments(filter),
  ]);

  return sendSuccess(res, expenses, 'Expenses retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const createExpense = asyncHandler(async (req: Request, res: Response) => {
  const expenseId = await getNextSequence('expense', 'HB-EXP-');
  const expense = await Expense.create({
    ...req.body,
    expenseId,
    createdBy: req.user?._id,
  });

  await logAudit({
    req,
    action: 'CREATE_EXPENSE',
    module: 'expenses',
    targetId: String(expense._id),
    details: { amount: expense.amount, paidByType: expense.paidByType },
  });

  return sendSuccess(res, expense, 'Expense recorded', 201);
});

export const approveRejectExpense = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body as { status: 'Approved' | 'Rejected' };
  const expense = await Expense.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { status, approvedBy: req.user?._id, approvedAt: new Date() },
    { new: true }
  );
  if (!expense) throw ApiError.notFound('Expense not found');
  await logAudit({ req, action: `EXPENSE_${status.toUpperCase()}`, module: 'expenses', targetId: String(expense._id) });
  return sendSuccess(res, expense, `Expense ${status.toLowerCase()}`);
});

export const deleteExpense = asyncHandler(async (req: Request, res: Response) => {
  const expense = await Expense.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!expense) throw ApiError.notFound('Expense not found');
  return sendSuccess(res, null, 'Expense deleted');
});

// --- REIMBURSEMENTS ---
export const listReimbursements = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = { isDeleted: false };
  if (req.query.status) filter.status = req.query.status;
  const records = await Reimbursement.find(filter)
    .populate('employee', 'employeeId fullName designation')
    .populate('approver', 'name')
    .sort({ createdAt: -1 });
  return sendSuccess(res, records, 'Reimbursements retrieved');
});

export const createReimbursement = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = req.body.employee || req.user?.employee;
  if (!employeeId) throw ApiError.badRequest('Employee profile is required');
  const reimbursementId = await getNextSequence('reimbursement', 'HB-RMB-');
  const record = await Reimbursement.create({
    ...req.body,
    reimbursementId,
    employee: employeeId,
  });
  return sendSuccess(res, record, 'Reimbursement claim submitted', 201);
});

export const decideReimbursement = asyncHandler(async (req: Request, res: Response) => {
  const { status, approverNotes, paymentReference } = req.body as {
    status: 'Approved' | 'Rejected' | 'Paid';
    approverNotes?: string;
    paymentReference?: string;
  };
  const update: Record<string, unknown> = {
    status,
    approver: req.user?._id,
    approverNotes,
  };
  if (status === 'Approved') update.approvedAt = new Date();
  if (status === 'Paid') {
    update.paidAt = new Date();
    update.paymentReference = paymentReference;
  }
  const record = await Reimbursement.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    update,
    { new: true }
  ).populate('employee', 'employeeId fullName');
  if (!record) throw ApiError.notFound('Reimbursement not found');
  return sendSuccess(res, record, `Reimbursement ${status.toLowerCase()}`);
});

// --- FINANCE SUMMARY ---
export const getFinanceSummary = asyncHandler(async (_req: Request, res: Response) => {
  const [incomeAgg, expenseAgg, directorExpAgg, outstandingAgg] = await Promise.all([
    Payment.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$incomeType', total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { isDeleted: false, status: { $ne: 'Rejected' } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { isDeleted: false, status: { $ne: 'Rejected' }, paidByType: 'Director' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Invoice.aggregate([
      { $match: { isDeleted: false, status: { $in: ['Sent', 'Partially Paid', 'Overdue'] } } },
      { $group: { _id: null, total: { $sum: '$outstandingAmount' } } },
    ]),
  ]);

  const totalIncome = incomeAgg.reduce((a, b) => a + b.total, 0);
  const totalExpenses = expenseAgg.reduce((a, b) => a + b.total, 0);

  return sendSuccess(res, {
    totalIncome,
    totalExpenses,
    netProfitLoss: totalIncome - totalExpenses,
    directorPaidExpenses: directorExpAgg[0]?.total || 0,
    outstandingReceivables: outstandingAgg[0]?.total || 0,
    incomeByType: incomeAgg,
    expensesByCategory: expenseAgg,
  });
});
