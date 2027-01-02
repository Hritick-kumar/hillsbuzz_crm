import { Request, Response } from 'express';
import { Client } from '../models/Client';
import { Contact } from '../models/Contact';
import { Lead } from '../models/Lead';
import { Deal } from '../models/Deal';
import { Project } from '../models/Project';
import { Quotation } from '../models/Quotation';
import { Invoice } from '../models/Invoice';
import { Payment } from '../models/Payment';
import { SupportTicket } from '../models/SupportTicket';
import { DocumentModel } from '../models/Document';
import { EmailLog } from '../models/EmailLog';
import { ActivityLog } from '../models/ActivityLog';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { logActivity, logAudit } from '../services/audit.service';

export const listClients = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const search = (req.query.search as string) || '';
  const status = req.query.status as string | undefined;
  const clientType = req.query.clientType as string | undefined;

  const filter: Record<string, unknown> = { isDeleted: req.path === '/trash' };
  if (status) filter.status = status;
  if (clientType) filter.clientType = clientType;
  if (search) {
    filter.$or = [
      { clientId: { $regex: search, $options: 'i' } },
      { name: { $regex: search, $options: 'i' } },
      { primaryContactName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { gstin: { $regex: search, $options: 'i' } },
    ];
  }

  const [clients, total] = await Promise.all([
    Client.find(filter)
      .populate('leadSource', 'convertedClient convertedDeal isDeleted')
      .populate('accountManager', 'employeeId fullName email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Client.countDocuments(filter),
  ]);

  return sendSuccess(res, clients, 'Clients retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const getClientProfile = asyncHandler(async (req: Request, res: Response) => {
  const client = await Client.findOne({ _id: req.params.id, isDeleted: false }).populate(
    'accountManager',
    'employeeId fullName email phone'
  );
  if (!client) throw ApiError.notFound('Client not found');

  const [
    contacts,
    leads,
    deals,
    projects,
    quotations,
    invoices,
    payments,
    tickets,
    documents,
    communications,
    activities,
  ] = await Promise.all([
    Contact.find({ client: client._id, isDeleted: false }).sort({ isPrimary: -1, createdAt: -1 }),
    Lead.find({ convertedClient: client._id, isDeleted: false }),
    Deal.find({ client: client._id, isDeleted: false }).sort({ createdAt: -1 }),
    Project.find({ client: client._id, isDeleted: false }).sort({ createdAt: -1 }),
    Quotation.find({ client: client._id, isDeleted: false }).sort({ createdAt: -1 }),
    Invoice.find({ client: client._id, isDeleted: false }).sort({ invoiceDate: -1 }),
    Payment.find({ client: client._id, isDeleted: false }).sort({ paymentDate: -1 }),
    SupportTicket.find({ client: client._id, isDeleted: false }).sort({ createdAt: -1 }),
    DocumentModel.find({ client: client._id, isDeleted: false }).sort({ createdAt: -1 }),
    EmailLog.find({ relatedEntityType: 'client', relatedEntityId: client._id }).sort({ createdAt: -1 }),
    ActivityLog.find({ entityType: 'client', entityId: client._id })
      .populate('performedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(30),
  ]);

  return sendSuccess(
    res,
    {
      client,
      contacts,
      leads,
      deals,
      projects,
      quotations,
      invoices,
      payments,
      tickets,
      documents,
      communications,
      activities,
    },
    'Client profile retrieved'
  );
});

export const createClient = asyncHandler(async (req: Request, res: Response) => {
  const clientId = await getNextSequence('client', 'HB-CLT-');
  const client = await Client.create({
    ...req.body,
    clientId,
    createdBy: req.user?._id,
  });

  // Create primary contact automatically
  await Contact.create({
    client: client._id,
    name: client.primaryContactName,
    email: client.email,
    phone: client.phone,
    whatsapp: client.whatsapp,
    isPrimary: true,
  });

  await logActivity({
    entityType: 'client',
    entityId: String(client._id),
    action: 'CREATED',
    description: `Client ${client.clientId} (${client.name}) created`,
    performedBy: req.user?._id,
  });

  return sendSuccess(res, client, 'Client created successfully', 201);
});

export const updateClient = asyncHandler(async (req: Request, res: Response) => {
  const client = await Client.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    req.body,
    { new: true, runValidators: true }
  );
  if (!client) throw ApiError.notFound('Client not found');

  await logActivity({
    entityType: 'client',
    entityId: String(client._id),
    action: 'UPDATED',
    description: `Client ${client.clientId} updated`,
    performedBy: req.user?._id,
  });

  return sendSuccess(res, client, 'Client updated successfully');
});

export const restoreClient = asyncHandler(async (req: Request, res: Response) => {
  const restored = await Client.findOneAndUpdate(
    { _id: req.params.id, isDeleted: true },
    { $set: { isDeleted: false }, $unset: { deletedAt: 1 } },
    { new: true }
  );
  if (!restored) throw ApiError.notFound('Client not found in trash');
  await logAudit({ req, action: 'RESTORE_CLIENT', module: 'clients', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Client restored');
});

export const deleteClient = asyncHandler(async (req: Request, res: Response) => {
  const client = await Client.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true, deletedAt: new Date() },
    { new: true }
  );
  if (!client) throw ApiError.notFound('Client not found');
  await logAudit({ req, action: 'DELETE_CLIENT', module: 'clients', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Client deleted');
});

// Contacts under a client
export const addContact = asyncHandler(async (req: Request, res: Response) => {
  const client = await Client.findOne({ _id: req.params.id, isDeleted: false });
  if (!client) throw ApiError.notFound('Client not found');

  if (req.body.isPrimary) {
    await Contact.updateMany({ client: client._id }, { isPrimary: false });
  }

  const contact = await Contact.create({
    ...req.body,
    client: client._id,
  });
  return sendSuccess(res, contact, 'Contact added', 201);
});

export const updateContact = asyncHandler(async (req: Request, res: Response) => {
  const contact = await Contact.findOneAndUpdate(
    { _id: req.params.contactId, client: req.params.id, isDeleted: false },
    req.body,
    { new: true }
  );
  if (!contact) throw ApiError.notFound('Contact not found');
  return sendSuccess(res, contact, 'Contact updated');
});

export const deleteContact = asyncHandler(async (req: Request, res: Response) => {
  const contact = await Contact.findOneAndUpdate(
    { _id: req.params.contactId, client: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!contact) throw ApiError.notFound('Contact not found');
  return sendSuccess(res, null, 'Contact deleted');
});
