import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, LogIn, LogOut, FileDown, Check, X } from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatINR, formatDateIN, formatDateTimeIN } from '@/lib/utils';
import { toast } from 'sonner';

// --- EMPLOYEES ---
export const EmployeesPage: React.FC = () => {
  const qc = useQueryClient();
  const { hasPermission } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    designation: '',
    department: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    employmentType: 'Full-Time',
    salaryInfo: { basic: 30000, hra: 12000, allowances: 8000, pfEnabled: true, esiEnabled: false, ptEnabled: true, tdsPercent: 0 },
  });

  const { data: empResp } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => (await api.get('/hr/employees?limit=100')).data,
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => (await api.get('/hr/departments')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload: typeof form) => api.post('/hr/employees', payload),
    onSuccess: () => {
      toast.success('Employee added');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed';
      toast.error(msg);
    },
  });

  const employees = empResp?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Employee Directory</h1>
          <p className="text-sm text-muted-foreground">Manage staff profiles, departments, and restricted compensation settings</p>
        </div>
        {hasPermission('employees', 'create') && (
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Add Employee
          </Button>
        )}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Employee</th>
                <th className="px-4 py-3 text-left">Department</th>
                <th className="px-4 py-3 text-left">Designation</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Joined</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {employees.map((e: { _id: string; employeeId: string; fullName: string; email: string; department?: { name: string }; designation: string; employmentType: string; joiningDate: string; employmentStatus: string }) => (
                <tr key={e._id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{e.fullName}</p>
                    <p className="text-xs text-muted-foreground">{e.employeeId} • {e.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{e.department?.name || '-'}</td>
                  <td className="px-4 py-3 text-xs">{e.designation}</td>
                  <td className="px-4 py-3 text-xs">{e.employmentType}</td>
                  <td className="px-4 py-3 text-xs">{formatDateIN(e.joiningDate)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(e.employmentStatus)}>{e.employmentStatus}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Employee">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1"><Label>Full Name *</Label><Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="space-y-1"><Label>Work Email *</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="space-y-1"><Label>Phone *</Label><Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="space-y-1"><Label>Designation *</Label><Input required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
          <div className="space-y-1">
            <Label>Department *</Label>
            <Select required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              <option value="">Select Department...</option>
              {(departments || []).map((d: { _id: string; name: string }) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1"><Label>Joining Date *</Label><Input type="date" required value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></div>
          {hasPermission('payroll', 'create') && (
            <>
              <div className="space-y-1"><Label>Basic Salary (INR)</Label><Input type="number" value={form.salaryInfo.basic} onChange={(e) => setForm({ ...form, salaryInfo: { ...form.salaryInfo, basic: Number(e.target.value) } })} /></div>
              <div className="space-y-1"><Label>HRA (INR)</Label><Input type="number" value={form.salaryInfo.hra} onChange={(e) => setForm({ ...form, salaryInfo: { ...form.salaryInfo, hra: Number(e.target.value) } })} /></div>
            </>
          )}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Add Employee</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// --- ATTENDANCE ---
export const AttendancePage: React.FC = () => {
  const qc = useQueryClient();
  const [selectedEmp, setSelectedEmp] = useState('');

  const { data: records } = useQuery({
    queryKey: ['attendance'],
    queryFn: async () => (await api.get('/hr/attendance')).data.data,
  });

  const { data: employees } = useQuery({
    queryKey: ['employees-mini'],
    queryFn: async () => (await api.get('/hr/employees?limit=100')).data.data,
  });

  const checkInMut = useMutation({
    mutationFn: () => api.post('/hr/attendance/check-in', selectedEmp ? { employee: selectedEmp } : {}),
    onSuccess: () => { toast.success('Checked in'); qc.invalidateQueries({ queryKey: ['attendance'] }); },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  });

  const checkOutMut = useMutation({
    mutationFn: () => api.post('/hr/attendance/check-out', selectedEmp ? { employee: selectedEmp } : {}),
    onSuccess: () => { toast.success('Checked out'); qc.invalidateQueries({ queryKey: ['attendance'] }); },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Attendance</h1>
          <p className="text-sm text-muted-foreground">Daily check-in, check-out, and work hour tracking</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select className="w-48" value={selectedEmp} onChange={(e) => setSelectedEmp(e.target.value)}>
            <option value="">My Profile</option>
            {(employees || []).map((e: { _id: string; fullName: string }) => <option key={e._id} value={e._id}>{e.fullName}</option>)}
          </Select>
          <Button size="sm" onClick={() => checkInMut.mutate()}><LogIn className="h-4 w-4 mr-1" /> Check In</Button>
          <Button size="sm" variant="outline" onClick={() => checkOutMut.mutate()}><LogOut className="h-4 w-4 mr-1" /> Check Out</Button>
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Employee</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Check In</th>
                <th className="px-4 py-3 text-left">Check Out</th>
                <th className="px-4 py-3 text-left">Hours</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(records || []).map((r: { _id: string; employee?: { fullName: string; employeeId: string }; date: string; checkIn?: string; checkOut?: string; workHours: number; status: string }) => (
                <tr key={r._id}>
                  <td className="px-4 py-3 font-medium">{r.employee?.fullName} ({r.employee?.employeeId})</td>
                  <td className="px-4 py-3 text-xs">{r.date}</td>
                  <td className="px-4 py-3 text-xs">{formatDateTimeIN(r.checkIn)}</td>
                  <td className="px-4 py-3 text-xs">{formatDateTimeIN(r.checkOut)}</td>
                  <td className="px-4 py-3 text-xs">{r.workHours}h</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(r.status)}>{r.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// --- LEAVES ---
export const LeavesPage: React.FC = () => {
  const qc = useQueryClient();
  const { hasPermission } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ employee: '', leaveType: 'Casual', startDate: '', endDate: '', reason: '' });

  const { data: leaves } = useQuery({
    queryKey: ['leaves'],
    queryFn: async () => (await api.get('/hr/leaves')).data.data,
  });

  const { data: employees } = useQuery({
    queryKey: ['employees-mini'],
    queryFn: async () => (await api.get('/hr/employees?limit=100')).data.data,
  });

  const submitMut = useMutation({
    mutationFn: () => api.post('/hr/leaves', form),
    onSuccess: () => { toast.success('Leave requested'); setModalOpen(false); qc.invalidateQueries({ queryKey: ['leaves'] }); },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  });

  const decideMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Approved' | 'Rejected' }) => api.patch(`/hr/leaves/${id}/decision`, { status }),
    onSuccess: () => { toast.success('Leave updated'); qc.invalidateQueries({ queryKey: ['leaves'] }); },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Leave Management</h1>
          <p className="text-sm text-muted-foreground">Submit and approve employee leave requests</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> Apply Leave</Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Employee</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Dates</th>
                <th className="px-4 py-3 text-left">Days</th>
                <th className="px-4 py-3 text-left">Reason</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(leaves || []).map((l: { _id: string; employee?: { fullName: string }; leaveType: string; startDate: string; endDate: string; days: number; reason: string; status: string }) => (
                <tr key={l._id}>
                  <td className="px-4 py-3 font-medium">{l.employee?.fullName}</td>
                  <td className="px-4 py-3 text-xs">{l.leaveType}</td>
                  <td className="px-4 py-3 text-xs">{formatDateIN(l.startDate)} → {formatDateIN(l.endDate)}</td>
                  <td className="px-4 py-3 text-xs">{l.days}</td>
                  <td className="px-4 py-3 text-xs">{l.reason}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(l.status)}>{l.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-1">
                    {l.status === 'Pending' && hasPermission('leaves', 'approve') && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => decideMut.mutate({ id: l._id, status: 'Approved' })}><Check className="h-3.5 w-3.5 text-emerald-600" /></Button>
                        <Button size="sm" variant="outline" onClick={() => decideMut.mutate({ id: l._id, status: 'Rejected' })}><X className="h-3.5 w-3.5 text-red-600" /></Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Apply for Leave">
        <form onSubmit={(e) => { e.preventDefault(); submitMut.mutate(); }} className="space-y-4">
          <div className="space-y-1">
            <Label>Employee</Label>
            <Select value={form.employee} onChange={(e) => setForm({ ...form, employee: e.target.value })}>
              <option value="">My Profile</option>
              {(employees || []).map((e: { _id: string; fullName: string }) => <option key={e._id} value={e._id}>{e.fullName}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Leave Type</Label>
            <Select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}>
              {['Casual', 'Sick', 'Earned', 'Unpaid', 'Maternity/Paternity'].map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1"><Label>Start Date *</Label><Input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
            <div className="space-y-1"><Label>End Date *</Label><Input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
          </div>
          <div className="space-y-1"><Label>Reason *</Label><Input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">Submit</Button></div>
        </form>
      </Modal>
    </div>
  );
};

// --- PAYROLL ---
export const PayrollPage: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const now = new Date();
  const [form, setForm] = useState({ employeeId: '', month: now.getMonth() + 1, year: now.getFullYear(), bonus: 0, otherDeductions: 0 });

  const { data: payrolls } = useQuery({
    queryKey: ['payroll'],
    queryFn: async () => (await api.get('/hr/payroll')).data.data,
  });

  const { data: employees } = useQuery({
    queryKey: ['employees-mini'],
    queryFn: async () => (await api.get('/hr/employees?limit=100')).data.data,
  });

  const genMut = useMutation({
    mutationFn: () => api.post('/hr/payroll/generate', form),
    onSuccess: () => { toast.success('Payroll generated'); setModalOpen(false); qc.invalidateQueries({ queryKey: ['payroll'] }); },
  });

  const markPaidMut = useMutation({
    mutationFn: (id: string) => api.patch(`/hr/payroll/${id}/mark-paid`, {}),
    onSuccess: () => { toast.success('Marked as paid'); qc.invalidateQueries({ queryKey: ['payroll'] }); },
  });

  const downloadSlip = async (id: string) => {
    const res = await api.get(`/hr/payroll/${id}/slip`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salary-slip.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Payroll Management</h1>
          <p className="text-sm text-muted-foreground">Configurable Indian payroll (PF, ESI, PT, TDS) & salary slip generation</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> Generate Payroll</Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Employee</th>
                <th className="px-4 py-3 text-left">Period</th>
                <th className="px-4 py-3 text-left">Gross</th>
                <th className="px-4 py-3 text-left">Deductions</th>
                <th className="px-4 py-3 text-left">Net Salary</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(payrolls || []).map((p: { _id: string; employee?: { fullName: string; employeeId: string }; month: number; year: number; grossSalary: number; totalDeductions: number; netSalary: number; status: string }) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-medium">{p.employee?.fullName}</td>
                  <td className="px-4 py-3 text-xs">{String(p.month).padStart(2, '0')}/{p.year}</td>
                  <td className="px-4 py-3 text-xs">{formatINR(p.grossSalary)}</td>
                  <td className="px-4 py-3 text-xs text-red-600">{formatINR(p.totalDeductions)}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-600">{formatINR(p.netSalary)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(p.status)}>{p.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-1">
                    <Button variant="ghost" size="sm" onClick={() => downloadSlip(p._id)}><FileDown className="h-4 w-4" /></Button>
                    {p.status !== 'Paid' && (
                      <Button variant="outline" size="sm" onClick={() => markPaidMut.mutate(p._id)}>Mark Paid</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Generate Monthly Payroll">
        <form onSubmit={(e) => { e.preventDefault(); genMut.mutate(); }} className="space-y-4">
          <div className="space-y-1">
            <Label>Employee *</Label>
            <Select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
              <option value="">Select Employee...</option>
              {(employees || []).map((e: { _id: string; fullName: string }) => <option key={e._id} value={e._id}>{e.fullName}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1"><Label>Month (1-12)</Label><Input type="number" min={1} max={12} value={form.month} onChange={(e) => setForm({ ...form, month: Number(e.target.value) })} /></div>
            <div className="space-y-1"><Label>Year</Label><Input type="number" min={2020} value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} /></div>
            <div className="space-y-1"><Label>Bonus (INR)</Label><Input type="number" min={0} value={form.bonus} onChange={(e) => setForm({ ...form, bonus: Number(e.target.value) })} /></div>
            <div className="space-y-1"><Label>Other Deductions</Label><Input type="number" min={0} value={form.otherDeductions} onChange={(e) => setForm({ ...form, otherDeductions: Number(e.target.value) })} /></div>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">Generate</Button></div>
        </form>
      </Modal>
    </div>
  );
};
