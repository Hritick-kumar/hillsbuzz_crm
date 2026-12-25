import { Request, Response } from 'express';
import { Employee } from '../models/Employee';
import { Department } from '../models/Department';
import { Attendance } from '../models/Attendance';
import { Leave } from '../models/Leave';
import { Payroll } from '../models/Payroll';
import { CompanySetting } from '../models/CompanySetting';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { hasPermission } from '../middleware/rbac.middleware';
import { notifyRoleUsers, createNotification } from '../services/notification.service';
import { generateSalarySlipPDF } from '../services/pdf.service';
import { logAudit } from '../services/audit.service';

// --- DEPARTMENTS ---
export const listDepartments = asyncHandler(async (_req: Request, res: Response) => {
  const departments = await Department.find({ isActive: true }).populate('head', 'employeeId fullName').sort({ name: 1 });
  return sendSuccess(res, departments, 'Departments retrieved');
});

export const createDepartment = asyncHandler(async (req: Request, res: Response) => {
  const dept = await Department.create(req.body);
  return sendSuccess(res, dept, 'Department created', 201);
});

// --- EMPLOYEES ---
export const listEmployees = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const search = (req.query.search as string) || '';
  const department = req.query.department as string | undefined;
  const status = req.query.status as string | undefined;

  const filter: Record<string, unknown> = { isDeleted: false };
  if (department) filter.department = department;
  if (status) filter.employmentStatus = status;
  if (search) {
    filter.$or = [
      { employeeId: { $regex: search, $options: 'i' } },
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { designation: { $regex: search, $options: 'i' } },
    ];
  }

  const canViewSalary = hasPermission(req.user, 'payroll', 'view');
  const query = Employee.find(filter)
    .populate('department', 'name code')
    .populate('reportingManager', 'employeeId fullName')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (canViewSalary) query.select('+salaryInfo');

  const [employees, total] = await Promise.all([query, Employee.countDocuments(filter)]);

  return sendSuccess(res, employees, 'Employees retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const getEmployeeById = asyncHandler(async (req: Request, res: Response) => {
  const canViewSalary = hasPermission(req.user, 'payroll', 'view');
  const query = Employee.findOne({ _id: req.params.id, isDeleted: false })
    .populate('department', 'name code')
    .populate('reportingManager', 'employeeId fullName');
  if (canViewSalary) query.select('+salaryInfo');

  const employee = await query;
  if (!employee) throw ApiError.notFound('Employee not found');
  return sendSuccess(res, employee, 'Employee retrieved');
});

export const createEmployee = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = await getNextSequence('employee', 'HB-EMP-');
  const { salaryInfo, ...rest } = req.body;

  const data: Record<string, unknown> = { ...rest, employeeId };
  if (salaryInfo && hasPermission(req.user, 'payroll', 'create')) {
    data.salaryInfo = salaryInfo;
  }

  const employee = await Employee.create(data);
  const populated = await Employee.findById(employee._id).populate('department', 'name code');
  await logAudit({ req, action: 'CREATE_EMPLOYEE', module: 'employees', targetId: String(employee._id) });
  return sendSuccess(res, populated, 'Employee created', 201);
});

export const updateEmployee = asyncHandler(async (req: Request, res: Response) => {
  const { salaryInfo, ...rest } = req.body;
  const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false }).select('+salaryInfo');
  if (!employee) throw ApiError.notFound('Employee not found');

  Object.assign(employee, rest);
  if (salaryInfo && hasPermission(req.user, 'payroll', 'edit')) {
    employee.salaryInfo = { ...employee.salaryInfo, ...salaryInfo };
  }
  await employee.save();

  const canViewSalary = hasPermission(req.user, 'payroll', 'view');
  const query = Employee.findById(employee._id).populate('department', 'name code');
  if (canViewSalary) query.select('+salaryInfo');
  const updated = await query;

  return sendSuccess(res, updated, 'Employee updated');
});

export const deleteEmployee = asyncHandler(async (req: Request, res: Response) => {
  const emp = await Employee.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!emp) throw ApiError.notFound('Employee not found');
  await logAudit({ req, action: 'DELETE_EMPLOYEE', module: 'employees', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Employee deleted');
});

// --- ATTENDANCE ---
export const listAttendance = asyncHandler(async (req: Request, res: Response) => {
  const date = req.query.date as string | undefined;
  const employee = req.query.employee as string | undefined;
  const filter: Record<string, unknown> = {};
  if (date) filter.date = date;
  if (employee) filter.employee = employee;

  const records = await Attendance.find(filter)
    .populate('employee', 'employeeId fullName designation')
    .sort({ date: -1, createdAt: -1 })
    .limit(200);
  return sendSuccess(res, records, 'Attendance records retrieved');
});

export const checkIn = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = req.body.employee || req.user?.employee;
  if (!employeeId) throw ApiError.badRequest('Employee profile is required to check in');

  const todayStr = new Date().toISOString().slice(0, 10);
  let record = await Attendance.findOne({ employee: employeeId, date: todayStr });
  if (record && record.checkIn) {
    throw ApiError.badRequest('Already checked in today');
  }

  record = await Attendance.findOneAndUpdate(
    { employee: employeeId, date: todayStr },
    { employee: employeeId, date: todayStr, checkIn: new Date(), status: 'Present' },
    { upsert: true, new: true }
  ).populate('employee', 'employeeId fullName');

  return sendSuccess(res, record, 'Checked in successfully');
});

export const checkOut = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = req.body.employee || req.user?.employee;
  if (!employeeId) throw ApiError.badRequest('Employee profile is required to check out');

  const todayStr = new Date().toISOString().slice(0, 10);
  const record = await Attendance.findOne({ employee: employeeId, date: todayStr });
  if (!record || !record.checkIn) {
    throw ApiError.badRequest('No check-in record found for today');
  }

  const now = new Date();
  const hours = Math.round(((now.getTime() - record.checkIn.getTime()) / (1000 * 60 * 60)) * 100) / 100;
  record.checkOut = now;
  record.workHours = hours;
  if (hours < 4) record.status = 'Half Day';
  await record.save();

  return sendSuccess(res, record, 'Checked out successfully');
});

// --- LEAVES ---
export const listLeaves = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.employee) filter.employee = req.query.employee;

  const leaves = await Leave.find(filter)
    .populate('employee', 'employeeId fullName designation leaveBalance')
    .populate('approver', 'name')
    .sort({ createdAt: -1 });
  return sendSuccess(res, leaves, 'Leaves retrieved');
});

export const requestLeave = asyncHandler(async (req: Request, res: Response) => {
  const employeeId = req.body.employee || req.user?.employee;
  if (!employeeId) throw ApiError.badRequest('Employee profile is required');

  const start = new Date(req.body.startDate);
  const end = new Date(req.body.endDate);
  const days = req.body.days || Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

  const leave = await Leave.create({
    employee: employeeId,
    leaveType: req.body.leaveType,
    startDate: start,
    endDate: end,
    days,
    reason: req.body.reason,
  });

  await notifyRoleUsers(['super_admin', 'director', 'hr_manager'], {
    title: 'New Leave Request',
    message: `A ${req.body.leaveType} leave request for ${days} day(s) has been submitted.`,
    type: 'info',
    category: 'leave',
    link: '/leaves',
  });

  const populated = await Leave.findById(leave._id).populate('employee', 'employeeId fullName');
  return sendSuccess(res, populated, 'Leave request submitted', 201);
});

export const approveRejectLeave = asyncHandler(async (req: Request, res: Response) => {
  const { status, approverNotes } = req.body as { status: 'Approved' | 'Rejected'; approverNotes?: string };
  const leave = await Leave.findById(req.params.id);
  if (!leave) throw ApiError.notFound('Leave request not found');
  if (leave.status !== 'Pending') throw ApiError.badRequest('Leave request has already been processed');

  leave.status = status;
  leave.approver = req.user?._id as never;
  leave.approverNotes = approverNotes;
  leave.approvedAt = new Date();
  await leave.save();

  const emp = await Employee.findById(leave.employee);
  if (emp) {
    if (status === 'Approved') {
      if (leave.leaveType === 'Casual') emp.leaveBalance.casual = Math.max(0, emp.leaveBalance.casual - leave.days);
      if (leave.leaveType === 'Sick') emp.leaveBalance.sick = Math.max(0, emp.leaveBalance.sick - leave.days);
      if (leave.leaveType === 'Earned') emp.leaveBalance.earned = Math.max(0, emp.leaveBalance.earned - leave.days);
      await emp.save();
    }
    if (emp.user) {
      await createNotification({
        recipient: emp.user,
        title: `Leave Request ${status}`,
        message: `Your ${leave.leaveType} leave request (${leave.days} day(s)) was ${status.toLowerCase()}.`,
        type: status === 'Approved' ? 'success' : 'warning',
        category: 'leave',
        link: '/leaves',
      });
    }
  }

  return sendSuccess(res, leave, `Leave ${status.toLowerCase()}`);
});

// --- PAYROLL ---
export const listPayroll = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.query.month) filter.month = Number(req.query.month);
  if (req.query.year) filter.year = Number(req.query.year);
  if (req.query.employee) filter.employee = req.query.employee;

  const records = await Payroll.find(filter)
    .populate('employee', 'employeeId fullName designation')
    .sort({ year: -1, month: -1 });
  return sendSuccess(res, records, 'Payroll records retrieved');
});

export const generatePayroll = asyncHandler(async (req: Request, res: Response) => {
  const { employeeId, month, year, bonus = 0, otherDeductions = 0, notes } = req.body;
  const emp = await Employee.findById(employeeId).select('+salaryInfo');
  if (!emp) throw ApiError.notFound('Employee not found');

  const s = emp.salaryInfo || {
    basic: 0,
    hra: 0,
    allowances: 0,
    pfEnabled: false,
    esiEnabled: false,
    ptEnabled: false,
    tdsPercent: 0,
  };

  const grossSalary = Math.round(s.basic + s.hra + s.allowances + Number(bonus));
  const pfDeduction = s.pfEnabled ? Math.round(Math.min(s.basic, 15000) * 0.12) : 0;
  const esiDeduction = s.esiEnabled && grossSalary <= 21000 ? Math.round(grossSalary * 0.0075) : 0;
  const professionalTax = s.ptEnabled ? 200 : 0;
  const tdsDeduction = s.tdsPercent > 0 ? Math.round((grossSalary * s.tdsPercent) / 100) : 0;
  const totalDeductions = pfDeduction + esiDeduction + professionalTax + tdsDeduction + Number(otherDeductions);
  const netSalary = Math.max(0, grossSalary - totalDeductions);

  const payroll = await Payroll.findOneAndUpdate(
    { employee: emp._id, month, year },
    {
      employee: emp._id,
      month,
      year,
      basic: s.basic,
      hra: s.hra,
      allowances: s.allowances,
      bonus: Number(bonus),
      grossSalary,
      pfDeduction,
      esiDeduction,
      professionalTax,
      tdsDeduction,
      otherDeductions: Number(otherDeductions),
      totalDeductions,
      netSalary,
      status: 'Processed',
      notes,
      createdBy: req.user?._id,
    },
    { upsert: true, new: true }
  ).populate('employee', 'employeeId fullName designation');

  return sendSuccess(res, payroll, 'Payroll generated', 201);
});

export const markPayrollPaid = asyncHandler(async (req: Request, res: Response) => {
  const payroll = await Payroll.findByIdAndUpdate(
    req.params.id,
    { status: 'Paid', paidDate: new Date(), paymentReference: req.body.paymentReference },
    { new: true }
  ).populate('employee', 'employeeId fullName designation');
  if (!payroll) throw ApiError.notFound('Payroll record not found');
  return sendSuccess(res, payroll, 'Payroll marked as paid');
});

export const downloadSalarySlipPDF = asyncHandler(async (req: Request, res: Response) => {
  const payroll = await Payroll.findById(req.params.id).populate('employee');
  if (!payroll) throw ApiError.notFound('Payroll record not found');

  const company = (await CompanySetting.findOne()) || (new CompanySetting() as never);
  const pdf = await generateSalarySlipPDF(payroll as never, company);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="salary-slip-${payroll.month}-${payroll.year}.pdf"`);
  return res.send(pdf);
});
