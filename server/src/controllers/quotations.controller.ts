import { Request, Response } from 'express';
import { Quotation } from '../models/Quotation';
import { Client, IClient } from '../models/Client';
import { Project } from '../models/Project';
import { Invoice } from '../models/Invoice';
import { CompanySetting } from '../models/CompanySetting';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { calculateGSTTotals } from '../utils/gstCalculator';
import { generateQuotationPDF } from '../services/pdf.service';
import { sendEmail } from '../services/email.service';
import { createDefaultProjectTasks } from '../services/automation.service';

export const listQuotations = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const status = req.query.status as string | undefined;
  const search = (req.query.search as string) || '';

  const filter: Record<string, unknown> = { isDeleted: false };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { quotationNumber: { $regex: search, $options: 'i' } },
      { title: { $regex: search, $options: 'i' } },
    ];
  }

  const [quotations, total] = await Promise.all([
    Quotation.find(filter)
      .populate('client', 'clientId name email')
      .populate('deal', 'dealId title')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Quotation.countDocuments(filter),
  ]);

  return sendSuccess(res, quotations, 'Quotations retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const createQuotation = asyncHandler(async (req: Request, res: Response) => {
  const { client, deal, title, serviceDescription, taxType, items, validityDate, termsAndConditions, overallDiscountAmount } = req.body;

  const clientDoc = await Client.findById(client);
  if (!clientDoc) throw ApiError.badRequest('Client not found');

  const calc = calculateGSTTotals({
    items,
    taxType: taxType || 'INTRA_STATE',
    overallDiscountAmount,
  });

  const quotationNumber = await getNextSequence('quotation', 'HB-QTN-2026-');
  const quotation = await Quotation.create({
    quotationNumber,
    client,
    deal: deal || undefined,
    title,
    serviceDescription,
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
    validityDate,
    termsAndConditions,
    createdBy: req.user?._id,
  });

  const populated = await Quotation.findById(quotation._id).populate('client', 'clientId name email');
  return sendSuccess(res, populated, 'Quotation created', 201);
});

export const updateQuotation = asyncHandler(async (req: Request, res: Response) => {
  const quotation = await Quotation.findOne({ _id: req.params.id, isDeleted: false });
  if (!quotation) throw ApiError.notFound('Quotation not found');

  const { items, taxType, overallDiscountAmount, ...rest } = req.body;
  Object.assign(quotation, rest);

  if (items) {
    const calc = calculateGSTTotals({
      items,
      taxType: taxType || quotation.taxType,
      overallDiscountAmount,
    });
    quotation.taxType = taxType || quotation.taxType;
    quotation.items = calc.items;
    quotation.subtotal = calc.subtotal;
    quotation.totalDiscount = calc.totalDiscount;
    quotation.taxableAmount = calc.taxableAmount;
    quotation.cgstTotal = calc.cgstTotal;
    quotation.sgstTotal = calc.sgstTotal;
    quotation.igstTotal = calc.igstTotal;
    quotation.totalTax = calc.totalTax;
    quotation.grandTotal = calc.grandTotal;
  }

  if (rest.status === 'Sent' && !quotation.sentAt) quotation.sentAt = new Date();
  if (rest.status === 'Accepted' && !quotation.acceptedAt) quotation.acceptedAt = new Date();

  await quotation.save();
  const populated = await Quotation.findById(quotation._id).populate('client', 'clientId name email');
  return sendSuccess(res, populated, 'Quotation updated');
});

export const deleteQuotation = asyncHandler(async (req: Request, res: Response) => {
  const quotation = await Quotation.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!quotation) throw ApiError.notFound('Quotation not found');
  return sendSuccess(res, null, 'Quotation deleted');
});

export const downloadQuotationPDF = asyncHandler(async (req: Request, res: Response) => {
  const quotation = await Quotation.findOne({ _id: req.params.id, isDeleted: false }).populate<{
    client: IClient;
  }>('client');
  if (!quotation) throw ApiError.notFound('Quotation not found');

  const company = (await CompanySetting.findOne()) || (new CompanySetting() as never);
  const pdfBuffer = await generateQuotationPDF(quotation as never, company);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${quotation.quotationNumber}.pdf"`);
  return res.send(pdfBuffer);
});

export const sendQuotationEmail = asyncHandler(async (req: Request, res: Response) => {
  const quotation = await Quotation.findOne({ _id: req.params.id, isDeleted: false }).populate<{
    client: IClient;
  }>('client');
  if (!quotation) throw ApiError.notFound('Quotation not found');

  const company = (await CompanySetting.findOne()) || (new CompanySetting() as never);
  const pdfBuffer = await generateQuotationPDF(quotation as never, company);

  const result = await sendEmail({
    to: quotation.client.email,
    subject: `Quotation ${quotation.quotationNumber}: ${quotation.title}`,
    html: `<p>Dear ${quotation.client.primaryContactName},</p><p>Please find attached quotation <strong>${quotation.quotationNumber}</strong> for <strong>${quotation.title}</strong>.</p><p>Grand Total: INR ${quotation.grandTotal.toFixed(2)}</p>`,
    relatedEntityType: 'client',
    relatedEntityId: String(quotation.client._id),
    sentBy: req.user?._id,
    attachments: [{ filename: `${quotation.quotationNumber}.pdf`, content: pdfBuffer }],
  });

  quotation.status = 'Sent';
  quotation.sentAt = new Date();
  await quotation.save();

  return sendSuccess(res, { quotation, emailResult: result }, result.message);
});

export const convertQuotation = asyncHandler(async (req: Request, res: Response) => {
  const quotation = await Quotation.findOne({ _id: req.params.id, isDeleted: false }).populate<{
    client: IClient;
  }>('client');
  if (!quotation) throw ApiError.notFound('Quotation not found');

  const { createProject = true, createInvoice = true } = req.body as {
    createProject?: boolean;
    createInvoice?: boolean;
  };

  let project = null;
  let invoice = null;

  if (createProject && !quotation.convertedProject) {
    const projectId = await getNextSequence('project', 'HB-PRJ-');
    project = await Project.create({
      projectId,
      name: quotation.title,
      client: quotation.client._id,
      deal: quotation.deal,
      quotation: quotation._id,
      description: quotation.serviceDescription,
      serviceType: 'Custom Software Development',
      projectValue: quotation.grandTotal,
      budget: quotation.taxableAmount,
      status: 'Planning',
      createdBy: req.user?._id,
    });
    quotation.convertedProject = project._id as never;
    await createDefaultProjectTasks(project._id as never, project.name, req.user?._id);
  }

  if (createInvoice && !quotation.convertedInvoice) {
    const invoiceNumber = await getNextSequence('invoice', 'HB-INV-2026-');
    const dueDate = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
    invoice = await Invoice.create({
      invoiceNumber,
      invoiceType: quotation.taxType === 'NON_GST' ? 'Commercial Invoice' : 'Tax Invoice',
      client: quotation.client._id,
      project: project?._id || quotation.convertedProject,
      quotation: quotation._id,
      invoiceDate: new Date(),
      dueDate,
      placeOfSupply: quotation.client.billingAddress?.state || 'Uttarakhand (05)',
      clientGstin: quotation.client.gstin,
      taxType: quotation.taxType,
      items: quotation.items,
      subtotal: quotation.subtotal,
      totalDiscount: quotation.totalDiscount,
      taxableAmount: quotation.taxableAmount,
      cgstTotal: quotation.cgstTotal,
      sgstTotal: quotation.sgstTotal,
      igstTotal: quotation.igstTotal,
      totalTax: quotation.totalTax,
      grandTotal: quotation.grandTotal,
      amountPaid: 0,
      outstandingAmount: quotation.grandTotal,
      status: 'Draft',
      termsAndConditions: quotation.termsAndConditions,
      createdBy: req.user?._id,
    });
    quotation.convertedInvoice = invoice._id as never;
  }

  quotation.status = 'Accepted';
  quotation.acceptedAt = quotation.acceptedAt || new Date();
  await quotation.save();

  return sendSuccess(res, { quotation, project, invoice }, 'Quotation converted successfully');
});
