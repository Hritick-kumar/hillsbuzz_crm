import { Request, Response } from 'express';
import { Notification } from '../models/Notification';
import { CompanySetting } from '../models/CompanySetting';
import { AuditLog } from '../models/AuditLog';
import { EmailLog } from '../models/EmailLog';
import { Lead } from '../models/Lead';
import { Client } from '../models/Client';
import { Employee } from '../models/Employee';
import { Project } from '../models/Project';
import { Task } from '../models/Task';
import { Deal } from '../models/Deal';
import { Invoice } from '../models/Invoice';
import { DocumentModel } from '../models/Document';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getIntegrationsStatus } from '../services/integration.service';
import { runScheduledAutomations } from '../services/automation.service';
import { logAudit } from '../services/audit.service';
import { sendEmail } from '../services/email.service';
import { markUserActive } from '../services/socket.service';

// --- NOTIFICATIONS ---
export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  if (req.query.active === '1') {
    markUserActive(req.user?._id);
  }
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ recipient: req.user?._id }).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ recipient: req.user?._id, isRead: false }),
  ]);
  return sendSuccess(res, { notifications, unreadCount }, 'Notifications retrieved');
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user?._id },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
  return sendSuccess(res, notif, 'Notification marked as read');
});

export const markAllNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
  await Notification.updateMany(
    { recipient: req.user?._id, isRead: false },
    { isRead: true, readAt: new Date() }
  );
  return sendSuccess(res, null, 'All notifications marked as read');
});

// --- COMPANY SETTINGS ---
export const getCompanySettings = asyncHandler(async (_req: Request, res: Response) => {
  let settings = await CompanySetting.findOne();
  if (!settings) {
    settings = await CompanySetting.create({});
  }
  return sendSuccess(res, settings, 'Company settings retrieved');
});

export const updateCompanySettings = asyncHandler(async (req: Request, res: Response) => {
  let settings = await CompanySetting.findOne();
  if (!settings) {
    settings = await CompanySetting.create(req.body);
  } else {
    Object.assign(settings, req.body);
    await settings.save();
  }
  await logAudit({ req, action: 'UPDATE_SETTINGS', module: 'settings' });
  return sendSuccess(res, settings, 'Company settings updated');
});

// --- INTEGRATIONS ---
export const listIntegrations = asyncHandler(async (_req: Request, res: Response) => {
  return sendSuccess(res, getIntegrationsStatus(), 'Integration statuses retrieved');
});

// --- AUDIT LOGS & EMAIL LOGS ---
export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(200, Number(req.query.limit) || 50);
  const logs = await AuditLog.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(limit);
  return sendSuccess(res, logs, 'Audit logs retrieved');
});

export const listEmailLogs = asyncHandler(async (_req: Request, res: Response) => {
  const logs = await EmailLog.find().sort({ createdAt: -1 }).limit(50);
  return sendSuccess(res, logs, 'Email logs retrieved');
});

export const sendTestEmail = asyncHandler(async (req: Request, res: Response) => {
  const company = await CompanySetting.findOne().select('contactEmail companyName').lean<{ contactEmail?: string; companyName?: string }>();
  const to = String(req.body?.to || company?.contactEmail || req.user?.email || 'info@hillsbuzz.com');
  const result = await sendEmail({
    to,
    subject: `${company?.companyName || 'HillsBuzz CRM'} — SMTP Test Email`,
    text: `This is a test email from HillsBuzz CRM to verify your SMTP configuration for ${to}.`,
    html: `<p>This is a test email from <strong>HillsBuzz CRM</strong> to verify your SMTP configuration for <strong>${to}</strong>.</p>`,
    sentBy: req.user?._id,
  });
  return sendSuccess(res, result, result.message);
});

// --- GLOBAL SEARCH ---
export const globalSearch = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  if (!q || q.length < 2) {
    return sendSuccess(res, { results: [] }, 'Query too short');
  }
  const regex = { $regex: q, $options: 'i' };

  const [leads, clients, employees, projects, tasks, deals, invoices, documents] = await Promise.all([
    Lead.find({ isDeleted: false, $or: [{ personName: regex }, { companyName: regex }, { leadId: regex }] })
      .limit(5)
      .select('leadId personName companyName status'),
    Client.find({ isDeleted: false, $or: [{ name: regex }, { clientId: regex }, { email: regex }] })
      .limit(5)
      .select('clientId name email'),
    Employee.find({ isDeleted: false, $or: [{ fullName: regex }, { employeeId: regex }, { designation: regex }] })
      .limit(5)
      .select('employeeId fullName designation'),
    Project.find({ isDeleted: false, $or: [{ name: regex }, { projectId: regex }] })
      .limit(5)
      .select('projectId name status'),
    Task.find({ isDeleted: false, $or: [{ title: regex }, { taskId: regex }] })
      .limit(5)
      .select('taskId title status'),
    Deal.find({ isDeleted: false, $or: [{ title: regex }, { dealId: regex }] })
      .limit(5)
      .select('dealId title stage value'),
    Invoice.find({ isDeleted: false, invoiceNumber: regex })
      .limit(5)
      .select('invoiceNumber grandTotal status'),
    DocumentModel.find({ isDeleted: false, $or: [{ title: regex }, { originalName: regex }] })
      .limit(5)
      .select('title documentType'),
  ]);

  return sendSuccess(
    res,
    { leads, clients, employees, projects, tasks, deals, invoices, documents },
    'Search results'
  );
});

// --- AUTOMATIONS ---
export const triggerAutomations = asyncHandler(async (_req: Request, res: Response) => {
  const summary = await runScheduledAutomations();
  return sendSuccess(res, summary, 'Automations executed');
});
