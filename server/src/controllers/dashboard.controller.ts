import { Request, Response } from 'express';
import { Lead } from '../models/Lead';
import { Client } from '../models/Client';
import { Deal } from '../models/Deal';
import { Project } from '../models/Project';
import { Task } from '../models/Task';
import { Employee } from '../models/Employee';
import { Attendance } from '../models/Attendance';
import { Leave } from '../models/Leave';
import { Invoice } from '../models/Invoice';
import { Payment } from '../models/Payment';
import { Expense } from '../models/Expense';
import { ActivityLog } from '../models/ActivityLog';
import { Notification } from '../models/Notification';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getDashboardStats = asyncHandler(async (req: Request, res: Response) => {
  const now = new Date();
  const startDate = req.query.startDate
    ? new Date(String(req.query.startDate))
    : new Date(now.getFullYear(), 0, 1);
  const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : now;

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const todayStr = now.toISOString().slice(0, 10);

  const employeeFilter = req.query.employee ? String(req.query.employee) : undefined;
  const projectFilter = req.query.project ? String(req.query.project) : undefined;
  const departmentFilter = req.query.department ? String(req.query.department) : undefined;

  // Finance aggregations
  const [
    totalRevAgg,
    monthlyRevAgg,
    outstandingAgg,
    totalExpAgg,
    monthlySeriesPayments,
    monthlySeriesExpenses,
  ] = await Promise.all([
    Payment.aggregate([
      { $match: { isDeleted: false, paymentDate: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: { isDeleted: false, paymentDate: { $gte: startOfMonth, $lte: now } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Invoice.aggregate([
      { $match: { isDeleted: false, status: { $in: ['Sent', 'Partially Paid', 'Overdue'] } } },
      { $group: { _id: null, total: { $sum: '$outstandingAmount' } } },
    ]),
    Expense.aggregate([
      {
        $match: {
          isDeleted: false,
          status: { $ne: 'Rejected' },
          expenseDate: { $gte: startDate, $lte: endDate },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: { isDeleted: false, paymentDate: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: { year: { $year: '$paymentDate' }, month: { $month: '$paymentDate' } },
          revenue: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Expense.aggregate([
      {
        $match: {
          isDeleted: false,
          status: { $ne: 'Rejected' },
          expenseDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: { year: { $year: '$expenseDate' }, month: { $month: '$expenseDate' } },
          expenses: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
  ]);

  const totalRevenue = totalRevAgg[0]?.total || 0;
  const monthlyRevenue = monthlyRevAgg[0]?.total || 0;
  const outstandingPayments = outstandingAgg[0]?.total || 0;
  const totalExpenses = totalExpAgg[0]?.total || 0;
  const netOperatingResult = totalRevenue - totalExpenses;

  // Clients & Leads
  const leadQuery: Record<string, unknown> = { isDeleted: false };
  if (employeeFilter) leadQuery.assignedTo = employeeFilter;

  const [
    totalClients,
    activeClients,
    totalLeads,
    convertedLeads,
    newLeads,
    qualifiedLeads,
    leadFunnelAgg,
    pendingFollowUps,
  ] = await Promise.all([
    Client.countDocuments({ isDeleted: false }),
    Client.countDocuments({ isDeleted: false, status: 'Active' }),
    Lead.countDocuments(leadQuery),
    Lead.countDocuments({ ...leadQuery, status: 'Won' }),
    Lead.countDocuments({ ...leadQuery, status: 'New' }),
    Lead.countDocuments({ ...leadQuery, status: 'Qualified' }),
    Lead.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Lead.find({
      isDeleted: false,
      status: { $nin: ['Won', 'Lost', 'Not Interested'] },
      nextFollowUpDate: { $ne: null },
    })
      .sort({ nextFollowUpDate: 1 })
      .limit(5)
      .select('leadId personName companyName nextFollowUpDate status phone'),
  ]);

  const conversionPercentage =
    totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0;

  // Deals
  const dealQuery: Record<string, unknown> = { isDeleted: false };
  if (employeeFilter) dealQuery.assignedTo = employeeFilter;

  const [activeDeals, wonDeals, lostDeals, pipelineAgg] = await Promise.all([
    Deal.countDocuments({ ...dealQuery, stage: { $nin: ['Won', 'Lost'] } }),
    Deal.countDocuments({ ...dealQuery, stage: 'Won' }),
    Deal.countDocuments({ ...dealQuery, stage: 'Lost' }),
    Deal.aggregate([
      { $match: { isDeleted: false, stage: { $nin: ['Won', 'Lost'] } } },
      { $group: { _id: null, total: { $sum: '$value' } } },
    ]),
  ]);

  // Projects
  const projQuery: Record<string, unknown> = { isDeleted: false };
  if (projectFilter) projQuery._id = projectFilter;
  if (employeeFilter) projQuery.assignedEmployees = employeeFilter;

  const [
    totalProjects,
    activeProjects,
    completedProjects,
    delayedProjects,
    upcomingDeadlines,
    projectStatusAgg,
  ] = await Promise.all([
    Project.countDocuments(projQuery),
    Project.countDocuments({
      ...projQuery,
      status: { $in: ['Planning', 'Requirement Gathering', 'In Progress', 'Testing', 'Client Review'] },
    }),
    Project.countDocuments({ ...projQuery, status: 'Completed' }),
    Project.countDocuments({
      ...projQuery,
      status: { $nin: ['Completed', 'Cancelled'] },
      deadline: { $lt: now },
    }),
    Project.find({
      ...projQuery,
      status: { $nin: ['Completed', 'Cancelled'] },
      deadline: { $gte: now },
    })
      .sort({ deadline: 1 })
      .limit(5)
      .populate('client', 'name')
      .select('projectId name deadline status progress client'),
    Project.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  // Employees & HR
  const empQuery: Record<string, unknown> = { isDeleted: false, employmentStatus: { $in: ['Active', 'Probation', 'On Leave'] } };
  if (departmentFilter) empQuery.department = departmentFilter;

  const [totalEmployees, presentToday, employeesOnLeave, pendingLeaveRequests] = await Promise.all([
    Employee.countDocuments(empQuery),
    Attendance.countDocuments({ date: todayStr, status: { $in: ['Present', 'Half Day'] } }),
    Employee.countDocuments({ isDeleted: false, employmentStatus: 'On Leave' }),
    Leave.countDocuments({ status: 'Pending' }),
  ]);

  // Tasks
  const userEmpId = req.user?.employee;
  const myTaskQuery: Record<string, unknown> = { isDeleted: false };
  if (userEmpId) myTaskQuery.assignedTo = userEmpId;
  else if (employeeFilter) myTaskQuery.assignedTo = employeeFilter;

  const [myTasks, overdueTasks, upcomingTasks, completedTasks] = await Promise.all([
    Task.countDocuments({ ...myTaskQuery, status: { $ne: 'Completed' } }),
    Task.countDocuments({
      isDeleted: false,
      status: { $ne: 'Completed' },
      dueDate: { $lt: now },
    }),
    Task.countDocuments({
      isDeleted: false,
      status: { $ne: 'Completed' },
      dueDate: { $gte: now },
    }),
    Task.countDocuments({ isDeleted: false, status: 'Completed' }),
  ]);

  // Recent activities & unread notifications
  const [recentActivities, unreadNotifications] = await Promise.all([
    ActivityLog.find().sort({ createdAt: -1 }).limit(10).populate('performedBy', 'name'),
    Notification.find({ recipient: req.user?._id }).sort({ createdAt: -1 }).limit(5),
  ]);

  // Merge monthly revenue & expenses for chart
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const chartMap = new Map<string, { month: string; revenue: number; expenses: number }>();
  for (const r of monthlySeriesPayments) {
    const key = `${r._id.year}-${r._id.month}`;
    chartMap.set(key, {
      month: `${monthNames[r._id.month - 1]} ${r._id.year}`,
      revenue: r.revenue,
      expenses: 0,
    });
  }
  for (const e of monthlySeriesExpenses) {
    const key = `${e._id.year}-${e._id.month}`;
    const existing = chartMap.get(key) || {
      month: `${monthNames[e._id.month - 1]} ${e._id.year}`,
      revenue: 0,
      expenses: 0,
    };
    existing.expenses = e.expenses;
    chartMap.set(key, existing);
  }

  return sendSuccess(res, {
    businessOverview: {
      totalRevenue,
      monthlyRevenue,
      outstandingPayments,
      totalExpenses,
      netOperatingResult,
      totalClients,
      activeClients,
      totalLeads,
      convertedLeads,
      conversionPercentage,
    },
    sales: {
      newLeads,
      qualifiedLeads,
      activeDeals,
      wonDeals,
      lostDeals,
      pipelineValue: pipelineAgg[0]?.total || 0,
    },
    projects: {
      totalProjects,
      activeProjects,
      completedProjects,
      delayedProjects,
      upcomingDeadlines,
    },
    employees: {
      totalEmployees,
      presentToday,
      employeesOnLeave,
      pendingLeaveRequests,
    },
    tasks: {
      myTasks,
      overdueTasks,
      upcomingTasks,
      completedTasks,
    },
    charts: {
      monthlyFinancials: Array.from(chartMap.values()),
      leadFunnel: leadFunnelAgg.map((item) => ({ status: item._id, count: item.count })),
      projectStatus: projectStatusAgg.map((item) => ({ status: item._id, count: item.count })),
    },
    recentActivities,
    pendingFollowUps,
    notifications: unreadNotifications,
  });
});
