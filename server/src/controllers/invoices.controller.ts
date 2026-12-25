import { Request, Response } from 'express';
import { Invoice } from '../models/Invoice';
import { Client, IClient } from '../models/Client';
import { CompanySetting } from '../models/CompanySetting';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { calculateGSTTotals } from '../utils/gstCalculator';
import { generateInvoicePDF } from '../services/pdf.service';
import { sendEmail } from '../services/email.service';
import { logAudit } from '../services/audit.service';

export const listInvoices = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const status = req.query.status as string | undefined;
  const search = (req.query.search as string) || '';

  const filter: Record<string, unknown> = { isDeleted: false };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [{ invoiceNumber: { $regex: search, $options: 'i' } }];
  }

  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .populate('client', 'clientId name email gstin')
      .populate('project', 'projectId name')
      .sort({ invoiceDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Invoice.countDocuments(filter),
  ]);

  return sendSuccess(res, invoices, 'Invoices retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const getInvoiceById = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: false })
    .populate('client')
    .populate('project', 'projectId name');
  if (!invoice) throw ApiError.notFound('Invoice not found');
  return sendSuccess(res, invoice, 'Invoice retrieved');
});

export const createInvoice = asyncHandler(async (req: Request, res: Response) => {
  const {
    client,
    project,
    invoiceType,
    invoiceDate,
    dueDate,
    placeOfSupply,
    taxType,
    items,
    overallDiscountAmount,
    isRecurring,
    recurringFrequency,
    termsAndConditions,
    notes,
  } = req.body;

  const clientDoc = await Client.findById(client);
  if (!clientDoc) throw ApiError.badRequest('Client not found');

  const calc = calculateGSTTotals({
    items,
    taxType: taxType || 'INTRA_STATE',
    overallDiscountAmount,
  });

  const prefixMap: Record<string, string> = {
    'Tax Invoice': 'HB-INV-2026-',
    'Commercial Invoice': 'HB-COM-2026-',
    'Proforma Invoice': 'HB-PI-2026-',
    'Credit Note': 'HB-CN-2026-',
    'Debit Note': 'HB-DN-2026-',
  };
  const prefix = prefixMap[invoiceType || 'Tax Invoice'] || 'HB-INV-2026-';
  const invoiceNumber = await getNextSequence('invoice', prefix);

  const invoice = await Invoice.create({
    invoiceNumber,
    invoiceType: invoiceType || 'Tax Invoice',
    client,
    project: project || undefined,
    invoiceDate: invoiceDate || new Date(),
    dueDate,
    placeOfSupply: placeOfSupply || clientDoc.billingAddress?.state || 'Uttarakhand (05)',
    clientGstin: clientDoc.gstin,
    taxType: taxType || 'INTRA_STATE',
    items: calc.items,
    subtotal: calc.subtotal,
    totalDiscount: calc.totalDiscount,
    taxableAmount: calc.taxableAmount,
    cgstTotal: calc.cgstTotal,
    sgstTotal: calc.sgstTotal,
    igstTotal: calc.igstTotal,
    totalTax: calc.totalTax,
    grandTotal: calc.grandTotal,
    amountPaid: 0,
    outstandingAmount: calc.grandTotal,
    status: 'Draft',
    isRecurring: Boolean(isRecurring),
    recurringFrequency,
    termsAndConditions,
    notes,
    createdBy: req.user?._id,
  });

  await logAudit({
    req,
    action: 'CREATE_INVOICE',
    module: 'invoices',
    targetId: String(invoice._id),
    details: { invoiceNumber, grandTotal: calc.grandTotal },
  });

  const populated = await Invoice.findById(invoice._id).populate('client', 'clientId name email gstin');
  return sendSuccess(res, populated, 'Invoice created', 201);
});

export const updateInvoice = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: false });
  if (!invoice) throw ApiError.notFound('Invoice not found');

  const { items, taxType, overallDiscountAmount, ...rest } = req.body;
  Object.assign(invoice, rest);

  if (items) {
    const calc = calculateGSTTotals({
      items,
      taxType: taxType || invoice.taxType,
      overallDiscountAmount,
    });
    invoice.taxType = taxType || invoice.taxType;
    invoice.items = calc.items;
    invoice.subtotal = calc.subtotal;
    invoice.totalDiscount = calc.totalDiscount;
    invoice.taxableAmount = calc.taxableAmount;
    invoice.cgstTotal = calc.cgstTotal;
    invoice.sgstTotal = calc.sgstTotal;
    invoice.igstTotal = calc.igstTotal;
    invoice.totalTax = calc.totalTax;
    invoice.grandTotal = calc.grandTotal;
    invoice.outstandingAmount = Math.max(0, Math.round((calc.grandTotal - invoice.amountPaid) * 100) / 100);
  }

  await invoice.save();
  const populated = await Invoice.findById(invoice._id).populate('client', 'clientId name email gstin');
  return sendSuccess(res, populated, 'Invoice updated');
});

export const deleteInvoice = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await Invoice.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!invoice) throw ApiError.notFound('Invoice not found');
  await logAudit({ req, action: 'DELETE_INVOICE', module: 'invoices', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Invoice deleted');
});

export const downloadInvoicePDF = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: false }).populate<{
    client: IClient;
  }>('client');
  if (!invoice) throw ApiError.notFound('Invoice not found');

  const company = (await CompanySetting.findOne()) || (new CompanySetting() as never);
  const pdfBuffer = await generateInvoicePDF(invoice as never, company);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  return res.send(pdfBuffer);
});

export const sendInvoiceEmail = asyncHandler(async (req: Request, res: Response) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, isDeleted: false }).populate<{
    client: IClient;
  }>('client');
  if (!invoice) throw ApiError.notFound('Invoice not found');

  const company = (await CompanySetting.findOne()) || (new CompanySetting() as never);
  const pdfBuffer = await generateInvoicePDF(invoice as never, company);

  const result = await sendEmail({
    to: invoice.client.email,
    subject: `Invoice ${invoice.invoiceNumber} from ${company.companyName || 'HillsBuzz Private Limited'}`,
    html: `<p>Dear ${invoice.client.primaryContactName},</p><p>Please find attached invoice <strong>${invoice.invoiceNumber}</strong>.</p><p>Total Amount: INR ${invoice.grandTotal.toFixed(2)}<br/>Outstanding: INR ${invoice.outstandingAmount.toFixed(2)}</p>`,
    relatedEntityType: 'client',
    relatedEntityId: String(invoice.client._id),
    sentBy: req.user?._id,
    attachments: [{ filename: `${invoice.invoiceNumber}.pdf`, content: pdfBuffer }],
  });

  if (invoice.status === 'Draft') {
    invoice.status = 'Sent';
    await invoice.save();
  }

  return sendSuccess(res, { invoice, emailResult: result }, result.message);
});
