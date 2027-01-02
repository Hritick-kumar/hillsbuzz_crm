import { undoConversion } from '../services/undoConversion';
import { Request, Response } from 'express';
import * as XLSX from 'xlsx';
import { Lead } from '../models/Lead';
import { Client } from '../models/Client';
import { Contact } from '../models/Contact';
import { Deal } from '../models/Deal';
import { ActivityLog } from '../models/ActivityLog';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { logActivity, logAudit } from '../services/audit.service';
import { onLeadAssigned } from '../services/automation.service';
import { parseLeadFile, ParsedLeadRow } from '../utils/leadFileParser';
import {
  sendWhatsAppMessage,
  isWhatsAppConfigured,
  normalizeWhatsAppPhone,
} from '../services/whatsapp.service';
import { WhatsAppMessage } from '../models/WhatsAppMessage';

export const listLeads = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const search = (req.query.search as string) || '';
  const status = req.query.status as string | undefined;
  const source = req.query.source as string | undefined;
  const priority = req.query.priority as string | undefined;
  const assignedTo = req.query.assignedTo as string | undefined;
  const city = req.query.city as string | undefined;
  const sortBy = (req.query.sortBy as string) || 'createdAt';
  const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

  const filter: Record<string, unknown> = { isDeleted: req.path === '/trash' };
  if (status) filter.status = status;
  if (source) filter.source = source;
  if (priority) filter.priority = priority;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (city) {
    filter.$and = [
      ...(Array.isArray(filter.$and) ? (filter.$and as Array<Record<string, unknown>>) : []),
      {
        $or: [
          { city: { $regex: city, $options: 'i' } },
          { 'notes.content': { $regex: city, $options: 'i' } },
        ],
      },
    ];
  }
  if (search) {
    filter.$or = [
      { leadId: { $regex: search, $options: 'i' } },
      { personName: { $regex: search, $options: 'i' } },
      { companyName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const allowedSortFields = new Set(['createdAt', 'estimatedBudget', 'nextFollowUpDate', 'personName']);
  const safeSortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';

  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .populate('assignedTo', 'employeeId fullName email')
      .populate('campaign', 'campaignId name channel')
      .sort({ [safeSortField]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit),
    Lead.countDocuments(filter),
  ]);

  return sendSuccess(res, leads, 'Leads retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const getLeadById = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.findOne({ _id: req.params.id, isDeleted: false })
    .populate('assignedTo', 'employeeId fullName email phone')
    .populate('notes.createdBy', 'name email')
    .populate('convertedClient', 'clientId name')
    .populate('convertedDeal', 'dealId title');
  if (!lead) throw ApiError.notFound('Lead not found');

  const activities = await ActivityLog.find({ entityType: 'lead', entityId: lead._id })
    .populate('performedBy', 'name')
    .sort({ createdAt: -1 })
    .limit(30);

  return sendSuccess(res, { lead, activities }, 'Lead retrieved');
});

export const createLead = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body;

  // Duplicate detection by email or phone
  const dupConditions: Array<Record<string, unknown>> = [{ phone: payload.phone }];
  if (payload.email) dupConditions.push({ email: payload.email.toLowerCase() });

  const duplicate = await Lead.findOne({
    isDeleted: false,
    $or: dupConditions,
  });

  if (duplicate && !payload.allowDuplicate) {
    throw ApiError.conflict(
      `Potential duplicate lead found (${duplicate.leadId}: ${duplicate.personName}). Pass allowDuplicate=true to force create.`
    );
  }

  const leadId = await getNextSequence('lead', 'HB-LEAD-');
  const lead = await Lead.create({
    ...payload,
    leadId,
    createdBy: req.user?._id,
  });

  await logActivity({
    entityType: 'lead',
    entityId: String(lead._id),
    action: 'CREATED',
    description: `Lead ${lead.leadId} created for ${lead.personName}`,
    performedBy: req.user?._id,
  });

  if (lead.assignedTo) {
    await onLeadAssigned(String(lead._id), lead.leadId, lead.personName, String(lead.assignedTo));
  }

  const populated = await Lead.findById(lead._id).populate('assignedTo', 'employeeId fullName');
  return sendSuccess(res, populated, 'Lead created successfully', 201);
});

export const updateLead = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.findOne({ _id: req.params.id, isDeleted: false });
  if (!lead) throw ApiError.notFound('Lead not found');

  const prevAssignedTo = lead.assignedTo ? String(lead.assignedTo) : undefined;
  const prevStatus = lead.status;

  Object.assign(lead, req.body);
  if (req.body.nextFollowUpDate) {
    lead.followUpReminderSent = false;
  }
  await lead.save();

  if (lead.assignedTo && String(lead.assignedTo) !== prevAssignedTo) {
    await onLeadAssigned(String(lead._id), lead.leadId, lead.personName, String(lead.assignedTo));
  }

  await logActivity({
    entityType: 'lead',
    entityId: String(lead._id),
    action: prevStatus !== lead.status ? 'STATUS_CHANGED' : 'UPDATED',
    description:
      prevStatus !== lead.status
        ? `Status changed from ${prevStatus} to ${lead.status}`
        : `Lead ${lead.leadId} updated`,
    performedBy: req.user?._id,
  });

  const populated = await Lead.findById(lead._id).populate('assignedTo', 'employeeId fullName');
  return sendSuccess(res, populated, 'Lead updated successfully');
});

export const restoreLead = asyncHandler(async (req: Request, res: Response) => {
  const restored = await Lead.findOneAndUpdate(
    { _id: req.params.id, isDeleted: true },
    { $set: { isDeleted: false }, $unset: { deletedAt: 1 } },
    { new: true }
  );
  if (!restored) throw ApiError.notFound('Lead not found in trash');
  await logAudit({ req, action: 'RESTORE_LEAD', module: 'leads', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Lead restored');
});

export const deleteLead = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true, deletedAt: new Date() },
    { new: true }
  );
  if (!lead) throw ApiError.notFound('Lead not found');
  await logAudit({ req, action: 'DELETE_LEAD', module: 'leads', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Lead deleted successfully');
});

export const addLeadNote = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.findOne({ _id: req.params.id, isDeleted: false });
  if (!lead) throw ApiError.notFound('Lead not found');

  lead.notes.push({
    content: req.body.content,
    createdBy: req.user?._id as never,
    createdAt: new Date(),
  });
  lead.lastContactedDate = new Date();
  await lead.save();

  await logActivity({
    entityType: 'lead',
    entityId: String(lead._id),
    action: 'NOTE_ADDED',
    description: `Added note: ${req.body.content.slice(0, 80)}`,
    performedBy: req.user?._id,
  });

  const populated = await Lead.findById(lead._id).populate('notes.createdBy', 'name email');
  return sendSuccess(res, populated?.notes || [], 'Note added');
});

export const bulkAssignLeads = asyncHandler(async (req: Request, res: Response) => {
  const { leadIds, assignedTo } = req.body as { leadIds: string[]; assignedTo: string };
  await Lead.updateMany(
    { _id: { $in: leadIds }, isDeleted: false },
    { $set: { assignedTo } }
  );
  return sendSuccess(res, { updated: leadIds.length }, 'Leads assigned successfully');
});

export const revertLead = asyncHandler(async (req: Request, res: Response) => {
  const result = await undoConversion(String(req.params.id), req.body?.client, req.body?.deal);
  await logActivity({
    entityType: 'lead', entityId: String(req.params.id), action: 'CONVERSION_REVERTED',
    description: 'Reopened as ' + result.status + '. Archived ' + result.clientId + ' and ' + result.dealId,
    performedBy: req.user?._id,
  });
  await logAudit({ req, action: 'REVERT_CONVERSION', module: 'leads', targetId: String(req.params.id) });
  return sendSuccess(res, result, 'Lead reopened');
});

export const convertLead = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.findOne({ _id: req.params.id, isDeleted: false });
  if (!lead) throw ApiError.notFound('Lead not found');
  if (lead.convertedClient) {
    throw ApiError.badRequest('Lead has already been converted');
  }

  const clientId = await getNextSequence('client', 'HB-CLT-');
  const client = await Client.create({
    clientId,
    name: lead.companyName || lead.personName,
    primaryContactName: lead.personName,
    email: lead.email || `client.${clientId.toLowerCase()}@example.com`,
    phone: lead.phone,
    whatsapp: lead.whatsapp,
    country: lead.country || 'India',
    billingAddress: { city: lead.city, country: lead.country || 'India' },
    website: lead.website,
    industry: lead.industry,
    clientType: lead.country && lead.country !== 'India' ? 'International Client' : 'Indian Client',
    accountManager: lead.assignedTo,
    leadSource: lead._id,
    createdBy: req.user?._id,
  });

  await Contact.create({
    client: client._id,
    name: lead.personName,
    email: client.email,
    phone: lead.phone,
    whatsapp: lead.whatsapp,
    isPrimary: true,
  });

  const dealId = await getNextSequence('deal', 'HB-DEAL-');
  const deal = await Deal.create({
    dealId,
    title: req.body.dealTitle || `${lead.requiredService} — ${client.name}`,
    client: client._id,
    lead: lead._id,
    value: req.body.dealValue ?? lead.estimatedBudget ?? 0,
    expectedClosingDate: lead.expectedClosingDate,
    assignedTo: lead.assignedTo,
    probability: 50,
    stage: 'Proposal',
    serviceCategory: lead.requiredService,
    createdBy: req.user?._id,
  });

  lead.previousStatus = lead.status;
  lead.status = 'Won';
  lead.convertedClient = client._id as never;
  lead.convertedDeal = deal._id as never;
  lead.convertedAt = new Date();
  await lead.save();

  await logActivity({
    entityType: 'lead',
    entityId: String(lead._id),
    action: 'CONVERTED',
    description: `Lead converted to Client ${client.clientId} and Deal ${deal.dealId}`,
    performedBy: req.user?._id,
  });

  return sendSuccess(res, { lead, client, deal }, 'Lead converted to client and deal');
});

export const getLeadAnalytics = asyncHandler(async (_req: Request, res: Response) => {
  const [bySource, byStatus, deletedCount] = await Promise.all([
    Lead.aggregate([
      { $match: { isDeleted: false } },
      {
        $group: {
          _id: '$source',
          total: { $sum: 1 },
          won: { $sum: { $cond: [{ $eq: ['$status', 'Won'] }, 1, 0] } },
          totalBudget: { $sum: '$estimatedBudget' },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Lead.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Lead.countDocuments({ isDeleted: true }),
  ]);

  return sendSuccess(res, { bySource, byStatus, deletedCount }, 'Lead analytics retrieved');
});

export const exportLeads = asyncHandler(async (_req: Request, res: Response) => {
  const leads = await Lead.find({ isDeleted: false }).populate('assignedTo', 'fullName').lean();
  const rows = leads.map((l) => ({
    LeadID: l.leadId,
    Name: l.personName,
    Company: l.companyName || '',
    Email: l.email || '',
    Phone: l.phone,
    Service: l.requiredService,
    Budget: l.estimatedBudget,
    Source: l.source,
    Status: l.status,
    Priority: l.priority,
    Country: l.country,
    City: l.city || '',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Leads');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'csv' });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="hillsbuzz-leads.csv"');
  return res.send(buf);
});

export const parseImportLeads = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('Please upload a file (.csv, .xlsx, .xls, .tsv, .json, .txt)');

  let parsedRows: ParsedLeadRow[] = [];
  try {
    parsedRows = parseLeadFile(req.file.buffer, req.file.originalname, req.file.mimetype);
  } catch (err) {
    throw ApiError.badRequest(
      `Could not parse file "${req.file.originalname}": ${err instanceof Error ? err.message : 'Unsupported format'}`
    );
  }

  if (!parsedRows.length) {
    throw ApiError.badRequest('No valid lead records found in the uploaded file.');
  }

  // Flag potential duplicates against existing CRM leads
  const emails = parsedRows.map((r) => r.email).filter((e): e is string => Boolean(e));
  const phones = parsedRows
    .map((r) => r.phone)
    .filter((p) => p && p !== 'Not Provided');

  const existingLeads = await Lead.find({
    isDeleted: false,
    $or: [
      ...(emails.length ? [{ email: { $in: emails } }] : []),
      ...(phones.length ? [{ phone: { $in: phones } }] : []),
    ],
  }).select('leadId personName email phone');

  const enriched = parsedRows.map((row) => {
    const dup = existingLeads.find(
      (ex) =>
        (row.email && ex.email === row.email) ||
        (row.phone && row.phone !== 'Not Provided' && ex.phone === row.phone)
    );
    return {
      ...row,
      isDuplicate: Boolean(dup),
      duplicateReason: dup ? `Matches ${dup.leadId} (${dup.personName})` : undefined,
    };
  });

  return sendSuccess(
    res,
    {
      fileName: req.file.originalname,
      totalParsed: enriched.length,
      rows: enriched,
    },
    `Parsed ${enriched.length} lead(s) from ${req.file.originalname}`
  );
});

export const importLeads = asyncHandler(async (req: Request, res: Response) => {
  let rows: ParsedLeadRow[] = [];
  const skipDuplicates = req.body?.skipDuplicates === true || req.body?.skipDuplicates === 'true';

  if (Array.isArray(req.body?.leads)) {
    rows = req.body.leads;
  } else if (req.file) {
    rows = parseLeadFile(req.file.buffer, req.file.originalname, req.file.mimetype);
  } else {
    throw ApiError.badRequest('Provide either a file upload or a parsed leads array');
  }

  let createdCount = 0;
  let skippedCount = 0;

  for (const row of rows) {
    const personName = String(row.personName || '').trim();
    const phone = String(row.phone || 'Not Provided').trim();
    if (!personName) continue;

    if (skipDuplicates) {
      const dupConds: Array<Record<string, unknown>> = [];
      if (row.email) dupConds.push({ email: row.email.toLowerCase() });
      if (phone && phone !== 'Not Provided') dupConds.push({ phone });
      if (dupConds.length > 0) {
        const exists = await Lead.findOne({ isDeleted: false, $or: dupConds }).select('_id');
        if (exists) {
          skippedCount++;
          continue;
        }
      }
    }

    const leadId = await getNextSequence('lead', 'HB-LEAD-');
    const created = await Lead.create({
      leadId,
      personName,
      companyName: row.companyName || undefined,
      email: row.email ? row.email.toLowerCase() : undefined,
      phone,
      whatsapp: row.whatsapp || undefined,
      city: row.city || undefined,
      country: row.country || 'India',
      requiredService: row.requiredService || 'Website Development',
      estimatedBudget: Number(row.estimatedBudget || 0),
      source: row.source || 'Other',
      priority: row.priority || 'Medium',
      status: 'New',
      notes: row.notes
        ? [{ content: row.notes, createdBy: req.user?._id as never, createdAt: new Date() }]
        : [],
      createdBy: req.user?._id,
    });

    await logActivity({
      entityType: 'lead',
      entityId: String(created._id),
      action: 'IMPORTED',
      description: `Lead ${leadId} imported for ${personName}`,
      performedBy: req.user?._id,
    });
    createdCount++;
  }

  return sendSuccess(
    res,
    { imported: createdCount, skippedDuplicates: skippedCount },
    `Imported ${createdCount} lead(s)${skippedCount ? ` (${skippedCount} duplicates skipped)` : ''}`
  );
});

export const getWhatsAppStatus = asyncHandler(async (_req: Request, res: Response) => {
  return sendSuccess(res, { configured: isWhatsAppConfigured() }, 'WhatsApp API status');
});

export const getLeadWhatsAppMessages = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.findOne({ _id: req.params.id, isDeleted: false }).select('phone whatsapp');
  if (!lead) throw ApiError.notFound('Lead not found');

  const normalized = normalizeWhatsAppPhone(lead.whatsapp || lead.phone);
  const messages = await WhatsAppMessage.find({
    $or: [
      { lead: lead._id },
      ...(normalized ? [{ phone: normalized }] : []),
    ],
  })
    .populate('sentBy', 'name')
    .sort({ createdAt: 1 })
    .limit(100);

  return sendSuccess(res, messages, 'WhatsApp messages retrieved');
});

export const sendLeadWhatsApp = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.findOne({ _id: req.params.id, isDeleted: false });
  if (!lead) throw ApiError.notFound('Lead not found');

  const rawTarget = lead.whatsapp || lead.phone;
  const normalized = normalizeWhatsAppPhone(rawTarget);
  if (!normalized) {
    throw ApiError.badRequest('This lead does not have a valid WhatsApp/mobile number.');
  }

  const { mode = 'template', templateName = 'hello_world', languageCode = 'en_US', bodyParams, textBody } = req.body as {
    mode?: 'template' | 'text';
    templateName?: string;
    languageCode?: string;
    bodyParams?: string[];
    textBody?: string;
  };

  const result = await sendWhatsAppMessage({
    to: normalized,
    mode,
    templateName,
    languageCode,
    bodyParams,
    textBody,
    relatedEntityType: 'lead',
    relatedEntityId: String(lead._id),
    sentBy: req.user?._id,
  });

  if (result.sent) {
    lead.lastContactedDate = new Date();
    await lead.save();

    await logActivity({
      entityType: 'lead',
      entityId: String(lead._id),
      action: 'WHATSAPP_QUEUED',
      description: `WhatsApp message sent to +${normalized} (awaiting delivery)`,
      performedBy: req.user?._id,
      metadata: { waMessageId: result.messageId },
    });
  }

  return sendSuccess(res, { ...result, to: normalized, lead }, result.message);
});
