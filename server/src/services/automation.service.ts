import { Lead } from '../models/Lead';
import { Task } from '../models/Task';
import { Invoice } from '../models/Invoice';
import { Employee } from '../models/Employee';
import { CompanySetting } from '../models/CompanySetting';
import { WhatsAppMessage } from '../models/WhatsAppMessage';
import { ActivityLog } from '../models/ActivityLog';
import { createNotification, notifyRoleUsers } from './notification.service';
import { sendEmail } from './email.service';
import { isAnyUserOnlineOnCRM } from './socket.service';
import { env } from '../config/env';
import { getNextSequence } from '../utils/sequence';
import { Types } from 'mongoose';

export const onLeadAssigned = async (leadId: string, leadCode: string, personName: string, employeeId?: string) => {
  if (!employeeId) return;
  const emp = await Employee.findById(employeeId).select('user fullName');
  if (emp?.user) {
    await createNotification({
      recipient: emp.user,
      title: 'New Lead Assigned',
      message: `Lead ${leadCode} (${personName}) has been assigned to you.`,
      type: 'info',
      category: 'lead',
      link: `/leads`,
    });
  }
};

export const createDefaultProjectTasks = async (projectId: Types.ObjectId, projectName: string, createdBy?: string) => {
  const settings = await CompanySetting.findOne();
  if (settings && settings.automationSettings?.autoCreateProjectTasks === false) return;

  const defaultTemplates = [
    { title: 'Project Kickoff & Requirement Sign-off', priority: 'High' as const, estimatedHours: 4 },
    { title: 'Architecture & UI/UX Wireframing', priority: 'High' as const, estimatedHours: 12 },
    { title: 'Core Development & API Integration', priority: 'Medium' as const, estimatedHours: 40 },
    { title: 'QA Testing & Security Review', priority: 'High' as const, estimatedHours: 12 },
    { title: 'Client UAT & Production Deployment', priority: 'Urgent' as const, estimatedHours: 8 },
  ];

  for (const tpl of defaultTemplates) {
    const taskId = await getNextSequence('task', 'HB-TSK-');
    await Task.create({
      taskId,
      title: `${tpl.title} — ${projectName}`,
      project: projectId,
      status: 'To Do',
      priority: tpl.priority,
      estimatedHours: tpl.estimatedHours,
      createdBy,
    });
  }
};

export const runScheduledAutomations = async (): Promise<{
  followUpReminders: number;
  overdueTasks: number;
  dueInvoices: number;
  purgedDeletedLeads: number;
}> => {
  const now = new Date();
  const settings = await CompanySetting.findOne();
  const followUpDays = settings?.automationSettings?.leadFollowUpDays || 3;
  const cutoffDate = new Date(now.getTime() - followUpDays * 24 * 60 * 60 * 1000);

  // 1. Lead follow-up reminders (prevent duplicate execution with followUpReminderSent)
  const staleLeads = await Lead.find({
    isDeleted: false,
    followUpReminderSent: { $ne: true },
    $or: [
      {
        status: { $in: ['New', 'Contacted', 'Qualified', 'Proposal Sent', 'Negotiation'] },
        nextFollowUpDate: { $lte: now },
      },
      {
        status: { $in: ['New', 'Contacted', 'Qualified'] },
        lastContactedDate: { $lte: cutoffDate },
      },
      {
        status: { $in: ['New', 'Contacted', 'Qualified'] },
        lastContactedDate: { $exists: false },
        createdAt: { $lte: cutoffDate },
      },
    ],
  }).limit(50);

  let followUpCount = 0;
  for (const lead of staleLeads) {
    const leadLink = `/leads?leadId=${lead._id}`;
    const msgText = `Follow-up due for ${lead.leadId} (${lead.personName}${lead.phone ? ` • ${lead.phone}` : ''}).`;
    let recipientEmail = settings?.contactEmail || 'info@hillsbuzz.com';
    let notifiedAssigned = false;

    if (lead.assignedTo) {
      const emp = await Employee.findById(lead.assignedTo).select('user email fullName');
      if (emp?.email) recipientEmail = emp.email;
      if (emp?.user) {
        await createNotification({
          recipient: emp.user,
          title: 'Lead Follow-up Reminder',
          message: msgText,
          type: 'warning',
          category: 'lead',
          link: leadLink,
        });
        notifiedAssigned = true;
      }
    }

    if (!notifiedAssigned) {
      await notifyRoleUsers(['super_admin', 'director', 'sales_manager'], {
        title: 'Lead Follow-up Reminder',
        message: msgText,
        type: 'warning',
        category: 'lead',
        link: leadLink,
      });
    }

    if (!isAnyUserOnlineOnCRM()) {
      await sendEmail({
        to: recipientEmail,
        subject: `Follow-up Reminder: ${lead.personName} (${lead.leadId})`,
        text: `${msgText}\n\nOpen lead: ${env.CLIENT_URL}${leadLink}`,
        html: `<p>${msgText}</p><p><a href="${env.CLIENT_URL}${leadLink}">Open Lead in CRM</a></p>`,
        relatedEntityType: 'lead',
        relatedEntityId: lead._id as Types.ObjectId,
      });
    }

    lead.followUpReminderSent = true;
    await lead.save();
    followUpCount++;
  }

  // 2. Overdue task notifications
  const overdueTasks = await Task.find({
    isDeleted: false,
    status: { $nin: ['Completed'] },
    dueDate: { $lt: now },
    overdueNotified: { $ne: true },
  }).limit(50);

  let overdueCount = 0;
  for (const task of overdueTasks) {
    if (task.assignedTo) {
      const emp = await Employee.findById(task.assignedTo).select('user');
      if (emp?.user) {
        await createNotification({
          recipient: emp.user,
          title: 'Overdue Task Alert',
          message: `Task ${task.taskId}: "${task.title}" is past its due date.`,
          type: 'error',
          category: 'task',
          link: `/tasks`,
        });
      }
    }
    task.overdueNotified = true;
    await task.save();
    overdueCount++;
  }

  // 3. Due / overdue invoice reminders
  const dueInvoices = await Invoice.find({
    isDeleted: false,
    status: { $in: ['Sent', 'Partially Paid'] },
    dueDate: { $lt: now },
    dueReminderSent: { $ne: true },
  }).limit(50);

  let invoiceCount = 0;
  for (const inv of dueInvoices) {
    inv.status = 'Overdue';
    inv.dueReminderSent = true;
    await inv.save();
    await notifyRoleUsers(['super_admin', 'director', 'accountant'], {
      title: 'Invoice Overdue',
      message: `Invoice ${inv.invoiceNumber} is overdue (Outstanding: INR ${inv.outstandingAmount}).`,
      type: 'warning',
      category: 'invoice',
      link: `/invoices`,
    });
    invoiceCount++;
  }

  // 4. Hard-delete leads that were soft-deleted more than 7 days ago
  const purgeCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const expiredLeads = await Lead.find({
    isDeleted: true,
    $or: [
      { deletedAt: { $lte: purgeCutoff } },
      { deletedAt: { $exists: false }, updatedAt: { $lte: purgeCutoff } },
    ],
  }).select('_id');

  let purgedDeletedLeads = 0;
  if (expiredLeads.length > 0) {
    const expiredIds = expiredLeads.map((l) => l._id);
    await Promise.all([
      WhatsAppMessage.deleteMany({ lead: { $in: expiredIds } }),
      ActivityLog.deleteMany({ entityType: 'lead', entityId: { $in: expiredIds } }),
      Lead.deleteMany({ _id: { $in: expiredIds } }),
    ]);
    purgedDeletedLeads = expiredIds.length;
  }

  return {
    followUpReminders: followUpCount,
    overdueTasks: overdueCount,
    dueInvoices: invoiceCount,
    purgedDeletedLeads,
  };
};
