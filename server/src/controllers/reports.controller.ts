import { Request, Response } from 'express';
import * as XLSX from 'xlsx';
import { Payment } from '../models/Payment';
import { Expense } from '../models/Expense';
import { Invoice } from '../models/Invoice';
import { Lead } from '../models/Lead';
import { Deal } from '../models/Deal';
import { Project } from '../models/Project';
import { Task } from '../models/Task';
import { Attendance } from '../models/Attendance';
import { SupportTicket } from '../models/SupportTicket';
import { Campaign } from '../models/Campaign';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getReportData = asyncHandler(async (req: Request, res: Response) => {
  const type = String(req.query.type || 'monthly_revenue');
  const startDate = req.query.startDate
    ? new Date(String(req.query.startDate))
    : new Date(new Date().getFullYear(), 0, 1);
  const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : new Date();

  let rows: Record<string, unknown>[] = [];

  if (type === 'monthly_revenue' || type === 'yearly_revenue') {
    const agg = await Payment.aggregate([
      { $match: { isDeleted: false, paymentDate: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id:
            type === 'yearly_revenue'
              ? { year: { $year: '$paymentDate' } }
              : { year: { $year: '$paymentDate' }, month: { $month: '$paymentDate' } },
          totalRevenue: { $sum: '$amount' },
          paymentsCount: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);
    rows = agg.map((a) => ({
      period: a._id.month ? `${String(a._id.month).padStart(2, '0')}-${a._id.year}` : String(a._id.year),
      totalRevenue: a.totalRevenue,
      paymentsCount: a.paymentsCount,
    }));
  } else if (type === 'client_revenue') {
    const agg = await Payment.aggregate([
      { $match: { isDeleted: false, client: { $ne: null }, paymentDate: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$client', totalRevenue: { $sum: '$amount' }, paymentsCount: { $sum: 1 } } },
      { $lookup: { from: 'clients', localField: '_id', foreignField: '_id', as: 'clientDoc' } },
      { $unwind: '$clientDoc' },
      { $sort: { totalRevenue: -1 } },
    ]);
    rows = agg.map((a) => ({
      clientId: a.clientDoc.clientId,
      clientName: a.clientDoc.name,
      totalRevenue: a.totalRevenue,
      paymentsCount: a.paymentsCount,
    }));
  } else if (type === 'project_profitability') {
    const projects = await Project.find({ isDeleted: false }).populate('client', 'name').lean();
    rows = await Promise.all(
      projects.map(async (p) => {
        const [revAgg, expAgg] = await Promise.all([
          Payment.aggregate([
            { $match: { isDeleted: false, project: p._id } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ]),
          Expense.aggregate([
            { $match: { isDeleted: false, status: { $ne: 'Rejected' }, project: p._id } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ]),
        ]);
        const revenue = revAgg[0]?.total || 0;
        const expenses = expAgg[0]?.total || 0;
        return {
          projectId: p.projectId,
          projectName: p.name,
          status: p.status,
          projectValue: p.projectValue,
          collectedRevenue: revenue,
          projectExpenses: expenses,
          netProfit: revenue - expenses,
        };
      })
    );
  } else if (type === 'outstanding_invoices') {
    const invs = await Invoice.find({
      isDeleted: false,
      status: { $in: ['Sent', 'Partially Paid', 'Overdue'] },
    })
      .populate('client', 'clientId name')
      .lean();
    rows = invs.map((i) => ({
      invoiceNumber: i.invoiceNumber,
      client: (i.client as { name?: string })?.name || '-',
      dueDate: i.dueDate,
      grandTotal: i.grandTotal,
      amountPaid: i.amountPaid,
      outstandingAmount: i.outstandingAmount,
      status: i.status,
    }));
  } else if (type === 'expense_report') {
    const agg = await Expense.aggregate([
      { $match: { isDeleted: false, status: { $ne: 'Rejected' }, expenseDate: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$category', totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { totalAmount: -1 } },
    ]);
    rows = agg.map((a) => ({ category: a._id, totalAmount: a.totalAmount, count: a.count }));
  } else if (type === 'lead_conversion' || type === 'lead_source') {
    const agg = await Lead.aggregate([
      { $match: { isDeleted: false } },
      {
        $group: {
          _id: '$source',
          totalLeads: { $sum: 1 },
          wonLeads: { $sum: { $cond: [{ $eq: ['$status', 'Won'] }, 1, 0] } },
          estimatedValue: { $sum: '$estimatedBudget' },
        },
      },
    ]);
    rows = agg.map((a) => ({
      source: a._id,
      totalLeads: a.totalLeads,
      wonLeads: a.wonLeads,
      conversionRate: a.totalLeads > 0 ? Math.round((a.wonLeads / a.totalLeads) * 1000) / 10 : 0,
      estimatedValue: a.estimatedValue,
    }));
  } else if (type === 'sales_performance') {
    const agg = await Deal.aggregate([
      { $match: { isDeleted: false } },
      {
        $group: {
          _id: '$stage',
          dealsCount: { $sum: 1 },
          totalValue: { $sum: '$value' },
        },
      },
    ]);
    rows = agg.map((a) => ({ stage: a._id, dealsCount: a.dealsCount, totalValue: a.totalValue }));
  } else if (type === 'employee_performance') {
    const agg = await Task.aggregate([
      { $match: { isDeleted: false, assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          totalTasks: { $sum: 1 },
          completedTasks: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        },
      },
      { $lookup: { from: 'employees', localField: '_id', foreignField: '_id', as: 'emp' } },
      { $unwind: '$emp' },
    ]);
    rows = agg.map((a) => ({
      employeeId: a.emp.employeeId,
      fullName: a.emp.fullName,
      totalTasks: a.totalTasks,
      completedTasks: a.completedTasks,
      completionRate: a.totalTasks > 0 ? Math.round((a.completedTasks / a.totalTasks) * 100) : 0,
    }));
  } else if (type === 'attendance_report') {
    const agg = await Attendance.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, avgHours: { $avg: '$workHours' } } },
    ]);
    rows = agg.map((a) => ({
      status: a._id,
      count: a.count,
      avgHours: Math.round((a.avgHours || 0) * 100) / 100,
    }));
  } else if (type === 'support_tickets') {
    const agg = await SupportTicket.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    rows = agg.map((a) => ({ status: a._id, count: a.count }));
  } else if (type === 'campaign_roi') {
    const campaigns = await Campaign.find({ isDeleted: false }).lean();
    rows = campaigns.map((c) => ({
      campaignId: c.campaignId,
      name: c.name,
      channel: c.channel,
      budget: c.budget,
      actualSpend: c.actualSpend,
      status: c.status,
    }));
  }

  // Optional export format
  const exportFormat = req.query.export as string | undefined;
  if (exportFormat === 'csv' || exportFormat === 'xlsx') {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: exportFormat });
    res.setHeader(
      'Content-Type',
      exportFormat === 'csv'
        ? 'text/csv'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="hillsbuzz-${type}.${exportFormat}"`);
    return res.send(buf);
  }

  return sendSuccess(res, { type, rows }, 'Report generated');
});
