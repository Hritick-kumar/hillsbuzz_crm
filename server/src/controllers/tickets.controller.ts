import { Request, Response } from 'express';
import { SupportTicket } from '../models/SupportTicket';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { notifyRoleUsers } from '../services/notification.service';

export const listTickets = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const filter: Record<string, unknown> = { isDeleted: false };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.client) filter.client = req.query.client;
  if (req.query.search) {
    filter.$or = [
      { ticketId: { $regex: String(req.query.search), $options: 'i' } },
      { subject: { $regex: String(req.query.search), $options: 'i' } },
    ];
  }

  const [tickets, total] = await Promise.all([
    SupportTicket.find(filter)
      .populate('client', 'clientId name')
      .populate('project', 'projectId name')
      .populate('assignedTo', 'employeeId fullName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    SupportTicket.countDocuments(filter),
  ]);

  return sendSuccess(res, tickets, 'Tickets retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const getTicketById = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, isDeleted: false })
    .populate('client', 'clientId name email')
    .populate('project', 'projectId name')
    .populate('assignedTo', 'employeeId fullName')
    .populate('comments.author', 'name email');
  if (!ticket) throw ApiError.notFound('Support ticket not found');
  return sendSuccess(res, ticket, 'Ticket retrieved');
});

export const createTicket = asyncHandler(async (req: Request, res: Response) => {
  const ticketId = await getNextSequence('ticket', 'HB-TKT-');
  const ticket = await SupportTicket.create({
    ...req.body,
    ticketId,
    createdBy: req.user?._id,
  });

  await notifyRoleUsers(['super_admin', 'admin', 'support_executive'], {
    title: 'New Support Ticket',
    message: `Ticket ${ticket.ticketId}: "${ticket.subject}" (${ticket.priority})`,
    type: ticket.priority === 'Urgent' ? 'error' : 'info',
    category: 'ticket',
    link: '/tickets',
  });

  const populated = await SupportTicket.findById(ticket._id)
    .populate('client', 'clientId name')
    .populate('project', 'projectId name');
  return sendSuccess(res, populated, 'Support ticket created', 201);
});

export const updateTicket = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, isDeleted: false });
  if (!ticket) throw ApiError.notFound('Support ticket not found');

  Object.assign(ticket, req.body);
  if ((ticket.status === 'Resolved' || ticket.status === 'Closed') && !ticket.resolvedAt) {
    ticket.resolvedAt = new Date();
  }
  await ticket.save();

  const populated = await SupportTicket.findById(ticket._id)
    .populate('client', 'clientId name')
    .populate('project', 'projectId name')
    .populate('assignedTo', 'employeeId fullName');
  return sendSuccess(res, populated, 'Ticket updated');
});

export const addTicketComment = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, isDeleted: false });
  if (!ticket) throw ApiError.notFound('Support ticket not found');

  ticket.comments.push({
    author: req.user?._id as never,
    message: req.body.message,
    isInternal: Boolean(req.body.isInternal),
    createdAt: new Date(),
  });
  if (!ticket.firstResponseAt && !req.body.isInternal) {
    ticket.firstResponseAt = new Date();
  }
  await ticket.save();

  const populated = await SupportTicket.findById(ticket._id).populate('comments.author', 'name email');
  return sendSuccess(res, populated?.comments || [], 'Comment added', 201);
});

export const deleteTicket = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await SupportTicket.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!ticket) throw ApiError.notFound('Support ticket not found');
  return sendSuccess(res, null, 'Ticket deleted');
});
