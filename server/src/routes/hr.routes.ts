import { Router } from 'express';
import { z } from 'zod';
import {
  listDepartments,
  createDepartment,
  listEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  listAttendance,
  checkIn,
  checkOut,
  listLeaves,
  requestLeave,
  approveRejectLeave,
  listPayroll,
  generatePayroll,
  markPayrollPaid,
  downloadSalarySlipPDF,
} from '../controllers/hr.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

// Departments
router.get('/departments', listDepartments);
router.post('/departments', requirePermission('employees', 'create'), createDepartment);

// Employees
router.get('/employees', requirePermission('employees', 'view'), listEmployees);
router.get('/employees/:id', requirePermission('employees', 'view'), getEmployeeById);
router.post(
  '/employees',
  requirePermission('employees', 'create'),
  validate({
    body: z.object({
      fullName: z.string().min(2),
      email: z.string().email(),
      phone: z.string().min(6),
      designation: z.string().min(2),
      department: z.string().min(1),
      joiningDate: z.string().min(1),
      employmentType: z.enum(['Full-Time', 'Part-Time', 'Contract', 'Intern']).optional(),
      reportingManager: z.string().optional(),
      salaryInfo: z.record(z.unknown()).optional(),
      address: z.record(z.unknown()).optional(),
      emergencyContact: z.record(z.unknown()).optional(),
    }),
  }),
  createEmployee
);
router.put('/employees/:id', requirePermission('employees', 'edit'), updateEmployee);
router.delete('/employees/:id', requirePermission('employees', 'delete'), deleteEmployee);

// Attendance
router.get('/attendance', requirePermission('attendance', 'view'), listAttendance);
router.post('/attendance/check-in', requirePermission('attendance', 'create'), checkIn);
router.post('/attendance/check-out', requirePermission('attendance', 'create'), checkOut);

// Leaves
router.get('/leaves', requirePermission('leaves', 'view'), listLeaves);
router.post(
  '/leaves',
  requirePermission('leaves', 'create'),
  validate({
    body: z.object({
      leaveType: z.enum(['Casual', 'Sick', 'Earned', 'Unpaid', 'Maternity/Paternity']),
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      reason: z.string().min(2),
      employee: z.string().optional(),
      days: z.coerce.number().optional(),
    }),
  }),
  requestLeave
);
router.patch(
  '/leaves/:id/decision',
  requirePermission('leaves', 'approve'),
  validate({
    body: z.object({
      status: z.enum(['Approved', 'Rejected']),
      approverNotes: z.string().optional(),
    }),
  }),
  approveRejectLeave
);

// Payroll (Strictly protected by 'payroll' permissions)
router.get('/payroll', requirePermission('payroll', 'view'), listPayroll);
router.post(
  '/payroll/generate',
  requirePermission('payroll', 'create'),
  validate({
    body: z.object({
      employeeId: z.string().min(1),
      month: z.coerce.number().min(1).max(12),
      year: z.coerce.number().min(2020).max(2100),
      bonus: z.coerce.number().min(0).optional(),
      otherDeductions: z.coerce.number().min(0).optional(),
      notes: z.string().optional(),
    }),
  }),
  generatePayroll
);
router.patch('/payroll/:id/mark-paid', requirePermission('payroll', 'approve'), markPayrollPaid);
router.get('/payroll/:id/slip', requirePermission('payroll', 'export'), downloadSalarySlipPDF);

export default router;
