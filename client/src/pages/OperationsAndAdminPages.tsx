import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Download, CheckCheck, Play, Upload, Eye } from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input, Select, Label, Textarea } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatINR, formatDateIN, formatDateTimeIN } from '@/lib/utils';
import { toast } from 'sonner';

// --- SUPPORT TICKETS ---
export const TicketsPage: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [commentMsg, setCommentMsg] = useState('');
  const [form, setForm] = useState({ subject: '', description: '', client: '', category: 'Support', priority: 'Medium' });

  const { data: ticketsResp } = useQuery({
    queryKey: ['tickets'],
    queryFn: async () => (await api.get('/tickets?limit=100')).data,
  });

  const { data: clients } = useQuery({
    queryKey: ['clients-mini'],
    queryFn: async () => (await api.get('/clients?limit=100')).data.data,
  });

  const { data: ticketDetail } = useQuery({
    queryKey: ['ticket-detail', detailId],
    queryFn: async () => (await api.get(`/tickets/${detailId}`)).data.data,
    enabled: Boolean(detailId),
  });

  const createMut = useMutation({
    mutationFn: () => api.post('/tickets', form),
    onSuccess: () => { toast.success('Ticket created'); setModalOpen(false); qc.invalidateQueries({ queryKey: ['tickets'] }); },
  });

  const updateStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.put(`/tickets/${id}`, { status }),
    onSuccess: () => { toast.success('Ticket updated'); qc.invalidateQueries({ queryKey: ['tickets'] }); qc.invalidateQueries({ queryKey: ['ticket-detail', detailId] }); },
  });

  const addCommentMut = useMutation({
    mutationFn: () => api.post(`/tickets/${detailId}/comments`, { message: commentMsg }),
    onSuccess: () => { setCommentMsg(''); qc.invalidateQueries({ queryKey: ['ticket-detail', detailId] }); },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Support Tickets</h1><p className="text-sm text-muted-foreground">Track client issues, SLA response times, and resolutions</p></div>
        <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> New Ticket</Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Ticket</th>
                <th className="px-4 py-3 text-left">Client</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-left">Priority</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(ticketsResp?.data || []).map((t: { _id: string; ticketId: string; subject: string; client?: { name: string }; category: string; priority: string; status: string }) => (
                <tr key={t._id}>
                  <td className="px-4 py-3"><p className="font-medium">{t.subject}</p><p className="text-xs text-muted-foreground">{t.ticketId}</p></td>
                  <td className="px-4 py-3 text-xs">{t.client?.name}</td>
                  <td className="px-4 py-3 text-xs">{t.category}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(t.priority)}>{t.priority}</Badge></td>
                  <td className="px-4 py-3">
                    <Select className="h-7 text-xs w-36" value={t.status} onChange={(e) => updateStatusMut.mutate({ id: t._id, status: e.target.value })}>
                      {['Open', 'In Progress', 'Waiting for Client', 'Resolved', 'Closed'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => setDetailId(t._id)}><Eye className="h-3.5 w-3.5 mr-1" /> View</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Support Ticket">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="space-y-4">
          <div className="space-y-1"><Label>Subject *</Label><Input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Client *</Label>
              <Select required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
                <option value="">Select Client...</option>
                {(clients || []).map((c: { _id: string; name: string }) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Priority</Label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {['Low', 'Medium', 'High', 'Urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
              </Select>
            </div>
          </div>
          <div className="space-y-1"><Label>Description *</Label><Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">Create Ticket</Button></div>
        </form>
      </Modal>

      <Modal open={Boolean(detailId)} onClose={() => setDetailId(null)} title={ticketDetail ? `${ticketDetail.ticketId} — ${ticketDetail.subject}` : 'Ticket'}>
        {ticketDetail && (
          <div className="space-y-4 text-sm">
            <p className="bg-muted/40 p-3 rounded-lg">{ticketDetail.description}</p>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {(ticketDetail.comments || []).map((c: { _id: string; message: string; author?: { name: string }; createdAt: string }) => (
                <div key={c._id} className="border rounded-lg p-2.5 text-xs">
                  <div className="flex justify-between text-muted-foreground mb-1"><strong>{c.author?.name || 'Staff'}</strong><span>{formatDateTimeIN(c.createdAt)}</span></div>
                  <p>{c.message}</p>
                </div>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); if (commentMsg.trim()) addCommentMut.mutate(); }} className="flex gap-2">
              <Input placeholder="Write a response..." value={commentMsg} onChange={(e) => setCommentMsg(e.target.value)} />
              <Button type="submit" size="sm">Reply</Button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};

// --- MARKETING CAMPAIGNS ---
export const MarketingPage: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', channel: 'Google Ads', budget: 10000, actualSpend: 0, startDate: new Date().toISOString().slice(0, 10) });

  const { data: campaigns } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => (await api.get('/campaigns')).data.data,
  });

  const createMut = useMutation({
    mutationFn: () => api.post('/campaigns', form),
    onSuccess: () => { toast.success('Campaign created'); setModalOpen(false); qc.invalidateQueries({ queryKey: ['campaigns'] }); },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Marketing & Campaigns</h1><p className="text-sm text-muted-foreground">Track campaign budgets, lead attribution, and ROI</p></div>
        <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> New Campaign</Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Campaign</th>
                <th className="px-4 py-3 text-left">Channel</th>
                <th className="px-4 py-3 text-left">Budget / Spend</th>
                <th className="px-4 py-3 text-left">Leads / Won</th>
                <th className="px-4 py-3 text-left">Revenue</th>
                <th className="px-4 py-3 text-left">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(campaigns || []).map((c: { _id: string; campaignId: string; name: string; channel: string; budget: number; actualSpend: number; leadsGenerated: number; convertedClients: number; revenueGenerated: number; roi: number }) => (
                <tr key={c._id}>
                  <td className="px-4 py-3"><p className="font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.campaignId}</p></td>
                  <td className="px-4 py-3 text-xs">{c.channel}</td>
                  <td className="px-4 py-3 text-xs">{formatINR(c.budget)} / {formatINR(c.actualSpend)}</td>
                  <td className="px-4 py-3 text-xs">{c.leadsGenerated} leads ({c.convertedClients} won)</td>
                  <td className="px-4 py-3 font-semibold text-emerald-600">{formatINR(c.revenueGenerated)}</td>
                  <td className="px-4 py-3"><Badge variant={c.roi >= 0 ? 'success' : 'destructive'}>{c.roi}%</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Campaign">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="space-y-4">
          <div className="space-y-1"><Label>Campaign Name *</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Channel</Label>
              <Select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
                {['Google Ads', 'Facebook Ads', 'Instagram', 'LinkedIn', 'Email Marketing', 'Referral', 'Organic Search'].map((ch) => <option key={ch} value={ch}>{ch}</option>)}
              </Select>
            </div>
            <div className="space-y-1"><Label>Budget (INR)</Label><Input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} /></div>
            <div className="space-y-1"><Label>Start Date</Label><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">Create</Button></div>
        </form>
      </Modal>
    </div>
  );
};

// --- DOCUMENTS ---
export const DocumentsPage: React.FC = () => {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState('Company Document');

  const { data: docs } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => (await api.get('/documents')).data.data,
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', title || file.name);
    fd.append('documentType', docType);
    try {
      await api.post('/documents', fd);
      toast.success('Document uploaded');
      setTitle('');
      qc.invalidateQueries({ queryKey: ['documents'] });
    } catch {
      toast.error('Upload failed');
    }
    e.target.value = '';
  };

  const downloadDoc = async (id: string, filename: string) => {
    const res = await api.get(`/documents/${id}/download`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Document Repository</h1><p className="text-sm text-muted-foreground">Authorized storage for contracts, invoices, agreements, and project files</p></div>

      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <Input className="w-60" placeholder="Document title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select className="w-48" value={docType} onChange={(e) => setDocType(e.target.value)}>
            {['Client Contract', 'Proposal', 'Quotation', 'Invoice', 'Employee Document', 'Project File', 'Agreement', 'Company Document', 'Receipt'].map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
          <label className="cursor-pointer inline-flex items-center h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">
            <Upload className="h-4 w-4 mr-1.5" /> Upload File
            <input type="file" className="hidden" onChange={handleUpload} />
          </label>
        </CardContent>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Title</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Uploaded By</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(docs || []).map((d: { _id: string; title: string; originalName: string; documentType: string; uploadedBy?: { name: string }; createdAt: string }) => (
                <tr key={d._id}>
                  <td className="px-4 py-3 font-medium">{d.title}</td>
                  <td className="px-4 py-3 text-xs">{d.documentType}</td>
                  <td className="px-4 py-3 text-xs">{d.uploadedBy?.name || '-'}</td>
                  <td className="px-4 py-3 text-xs">{formatDateIN(d.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => downloadDoc(d._id, d.originalName)}><Download className="h-3.5 w-3.5 mr-1" /> Download</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// --- REPORTS ---
export const ReportsPage: React.FC = () => {
  const [reportType, setReportType] = useState('monthly_revenue');
  const { data } = useQuery({
    queryKey: ['report', reportType],
    queryFn: async () => (await api.get(`/reports?type=${reportType}`)).data.data,
  });

  const exportReport = async (fmt: 'csv' | 'xlsx') => {
    const res = await api.get(`/reports?type=${reportType}&export=${fmt}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hillsbuzz-${reportType}.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const rows: Record<string, unknown>[] = data?.rows || [];
  const cols = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Reports & Analytics</h1><p className="text-sm text-muted-foreground">Live database reports with CSV & Excel exports</p></div>
        <div className="flex flex-wrap gap-2">
          <Select className="w-56" value={reportType} onChange={(e) => setReportType(e.target.value)}>
            <option value="monthly_revenue">Monthly Revenue</option>
            <option value="yearly_revenue">Yearly Revenue</option>
            <option value="client_revenue">Client-wise Revenue</option>
            <option value="project_profitability">Project Profitability</option>
            <option value="outstanding_invoices">Outstanding Invoices</option>
            <option value="expense_report">Expense Breakdown</option>
            <option value="lead_conversion">Lead Source & Conversion</option>
            <option value="sales_performance">Sales Pipeline Performance</option>
            <option value="employee_performance">Employee Task Performance</option>
            <option value="attendance_report">Attendance Summary</option>
            <option value="support_tickets">Support Ticket Performance</option>
            <option value="campaign_roi">Campaign Summary</option>
          </Select>
          <Button variant="outline" size="sm" onClick={() => exportReport('csv')}><Download className="h-3.5 w-3.5 mr-1" /> CSV</Button>
          <Button variant="outline" size="sm" onClick={() => exportReport('xlsx')}><Download className="h-3.5 w-3.5 mr-1" /> Excel</Button>
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          {rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No records found for this report.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>{cols.map((c) => <th key={c} className="px-4 py-3 text-left">{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r, idx) => (
                  <tr key={idx}>
                    {cols.map((c) => <td key={c} className="px-4 py-3 text-xs">{String(r[c] ?? '-')}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
};

// --- NOTIFICATIONS ---
export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/system/notifications')).data.data,
  });

  const markAllMut = useMutation({
    mutationFn: () => api.patch('/system/notifications/read-all'),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['notifications-count'] }); },
  });

  const markOneMut = useMutation({
    mutationFn: (id: string) => api.patch(`/system/notifications/${id}/read`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['notifications-count'] }); },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Notifications</h1><p className="text-sm text-muted-foreground">Real-time alerts, reminders, and workflow notifications</p></div>
        <Button size="sm" variant="outline" onClick={() => markAllMut.mutate()}><CheckCheck className="h-4 w-4 mr-1" /> Mark All Read</Button>
      </div>
      <div className="space-y-2">
        {(data?.notifications || []).map((n: { _id: string; title: string; message: string; isRead: boolean; link?: string; createdAt: string }) => (
          <Card
            key={n._id}
            onClick={() => {
              if (!n.isRead) markOneMut.mutate(n._id);
              if (n.link) navigate(n.link);
            }}
            className={`${n.isRead ? 'opacity-70' : 'border-primary/40'} ${n.link ? 'cursor-pointer hover:border-primary transition-colors' : ''}`}
          >
            <CardContent className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.message}</p>
                <p className="text-[11px] text-muted-foreground mt-1">{formatDateTimeIN(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    markOneMut.mutate(n._id);
                  }}
                >
                  Mark Read
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

// --- SETTINGS & ADMIN ---
export const SettingsPage: React.FC = () => {
  const qc = useQueryClient();
  const { user: currentUser } = useAuth();
  const isCurrentSuperAdmin = currentUser?.role?.slug === 'super_admin';
  const [tab, setTab] = useState<'company' | 'integrations' | 'users' | 'roles' | 'email_logs' | 'audit'>('company');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: '', phone: '' });
  const [roleForm, setRoleForm] = useState<{
    name: string;
    description: string;
    permissions: Record<string, string[]>;
  }>({
    name: '',
    description: '',
    permissions: { dashboard: ['view'], leads: ['view', 'create', 'edit'] },
  });

  const { data: settings } = useQuery({
    queryKey: ['company-settings'],
    queryFn: async () => (await api.get('/system/settings')).data.data,
  });

  const { data: integrations } = useQuery({
    queryKey: ['integrations'],
    queryFn: async () => (await api.get('/system/integrations')).data.data,
  });

  const { data: usersResp } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data,
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: async () =>
      (await api.get('/roles')).data.data as {
        roles: Array<{ _id: string; name: string; slug: string; description?: string; isSystem: boolean; permissions: Array<{ module: string; actions: string[] }> }>;
        modules: string[];
      },
  });

  const createUserMut = useMutation({
    mutationFn: () => api.post('/users', userForm),
    onSuccess: () => {
      toast.success('Sub-user created');
      setUserModalOpen(false);
      setUserForm({ name: '', email: '', password: '', role: '', phone: '' });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create user'),
  });

  const updateUserRoleMut = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => api.put(`/users/${id}`, { role }),
    onSuccess: () => { toast.success('User role updated'); qc.invalidateQueries({ queryKey: ['users'] }); },
  });

  const toggleUserMut = useMutation({
    mutationFn: (id: string) => api.patch(`/users/${id}/toggle-status`),
    onSuccess: () => { toast.success('User status updated'); qc.invalidateQueries({ queryKey: ['users'] }); },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed'),
  });

  const createRoleMut = useMutation({
    mutationFn: () =>
      api.post('/roles', {
        name: roleForm.name,
        description: roleForm.description,
        permissions: Object.entries(roleForm.permissions)
          .filter(([, actions]) => actions.length > 0)
          .map(([module, actions]) => ({ module, actions })),
      }),
    onSuccess: () => {
      toast.success('Custom role created');
      setRoleModalOpen(false);
      setRoleForm({ name: '', description: '', permissions: { dashboard: ['view'] } });
      qc.invalidateQueries({ queryKey: ['roles'] });
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create role'),
  });

  const toggleRolePerm = (mod: string, action: string) => {
    setRoleForm((prev) => {
      const current = prev.permissions[mod] || [];
      const next = current.includes(action) ? current.filter((a) => a !== action) : [...current, action];
      return { ...prev, permissions: { ...prev.permissions, [mod]: next } };
    });
  };

  const { data: auditLogs } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => (await api.get('/system/audit-logs')).data.data,
  });

  const { data: emailLogs } = useQuery({
    queryKey: ['email-logs'],
    queryFn: async () => (await api.get('/system/email-logs')).data.data,
  });

  const testEmailMut = useMutation({
    mutationFn: () => api.post('/system/email-test', {}),
    onSuccess: (res) => {
      const data = res.data.data as { sent: boolean; message: string };
      qc.invalidateQueries({ queryKey: ['email-logs'] });
      if (data.sent) toast.success(data.message);
      else toast.error(data.message);
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Test email failed'),
  });

  const [companyForm, setCompanyForm] = useState<Record<string, string>>({});
  const saveSettingsMut = useMutation({
    mutationFn: () => api.put('/system/settings', companyForm),
    onSuccess: () => { toast.success('Settings saved'); qc.invalidateQueries({ queryKey: ['company-settings'] }); },
  });

  const runAutomationsMut = useMutation({
    mutationFn: () => api.post('/system/automations/run'),
    onSuccess: (res) => toast.success(`Automations executed: ${JSON.stringify(res.data.data)}`),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Settings & Administration</h1><p className="text-sm text-muted-foreground">Company profile, integrations, user access, and audit logs</p></div>
        <Button size="sm" variant="outline" onClick={() => runAutomationsMut.mutate()}><Play className="h-3.5 w-3.5 mr-1" /> Run Workflows Now</Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-2">
        {([
          { id: 'company', label: 'company' },
          { id: 'integrations', label: 'integrations' },
          { id: 'users', label: 'users' },
          { id: 'roles', label: 'roles' },
          { id: 'email_logs', label: 'email logs' },
          { id: 'audit', label: 'audit' },
        ] as const).map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${tab === t.id ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'company' && settings && (
        <Card>
          <CardHeader><CardTitle>Company Information — HillsBuzz Private Limited</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1"><Label>Company Name</Label><Input defaultValue={settings.companyName} onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })} /></div>
            <div className="space-y-1"><Label>Contact Email</Label><Input defaultValue={settings.contactEmail} onChange={(e) => setCompanyForm({ ...companyForm, contactEmail: e.target.value })} /></div>
            <div className="space-y-1"><Label>GSTIN</Label><Input defaultValue={settings.gstin} onChange={(e) => setCompanyForm({ ...companyForm, gstin: e.target.value })} /></div>
            <div className="space-y-1"><Label>PAN</Label><Input defaultValue={settings.pan} onChange={(e) => setCompanyForm({ ...companyForm, pan: e.target.value })} /></div>
            <div className="space-y-1"><Label>CIN</Label><Input defaultValue={settings.cin} onChange={(e) => setCompanyForm({ ...companyForm, cin: e.target.value })} /></div>
            <div className="space-y-1"><Label>Financial Year</Label><Input defaultValue={settings.financialYear} onChange={(e) => setCompanyForm({ ...companyForm, financialYear: e.target.value })} /></div>
            <div className="sm:col-span-2 flex justify-end"><Button onClick={() => saveSettingsMut.mutate()}>Save Company Settings</Button></div>
          </CardContent>
        </Card>
      )}

      {tab === 'integrations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(integrations || []).map((intg: { key: string; name: string; category: string; status: string; setupNote: string; requiredEnvVars: string[] }) => (
            <Card key={intg.key}>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">{intg.name}</h3>
                  <Badge variant={statusVariant(intg.status)}>{intg.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{intg.setupNote}</p>
                <p className="text-[11px] font-mono bg-muted p-2 rounded">{intg.requiredEnvVars.join(', ')}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Create sub-users and assign roles with limited module access.</p>
            <Button size="sm" onClick={() => setUserModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add Sub-User</Button>
          </div>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr><th className="px-4 py-3 text-left">Name</th><th className="px-4 py-3 text-left">Email</th><th className="px-4 py-3 text-left">Role</th><th className="px-4 py-3 text-left">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y">
                  {(usersResp?.data || []).map((u: { _id: string; name: string; email: string; role?: { _id: string; name: string; slug?: string }; isActive: boolean }) => {
                    const isTargetSuperAdmin = u.role?.slug === 'super_admin';
                    const isSelf = u._id === currentUser?._id;
                    const canEditTarget = !isTargetSuperAdmin || isCurrentSuperAdmin;
                    return (
                    <tr key={u._id}>
                      <td className="px-4 py-3 font-medium">{u.name}</td>
                      <td className="px-4 py-3 text-xs">{u.email}</td>
                      <td className="px-4 py-3 text-xs">
                        <Select
                          className="h-7 text-xs w-44"
                          disabled={!canEditTarget}
                          value={u.role?._id || ''}
                          onChange={(e) => updateUserRoleMut.mutate({ id: u._id, role: e.target.value })}
                        >
                          {(rolesData?.roles || [])
                            .filter((r) => isCurrentSuperAdmin || r.slug !== 'super_admin' || r._id === u.role?._id)
                            .map((r) => (
                              <option key={r._id} value={r._id}>{r.name}</option>
                            ))}
                        </Select>
                      </td>
                      <td className="px-4 py-3"><Badge variant={u.isActive ? 'success' : 'destructive'}>{u.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        {isTargetSuperAdmin || isSelf ? (
                          <Badge variant="secondary">{isTargetSuperAdmin ? 'Protected' : 'You'}</Badge>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => toggleUserMut.mutate(u._id)}>
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Manage built-in roles or create custom roles with granular module permissions.</p>
            <Button size="sm" onClick={() => setRoleModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> Create Custom Role</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(rolesData?.roles || []).map((r) => (
              <Card key={r._id}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm">{r.name}</h3>
                    <Badge variant={r.isSystem ? 'secondary' : 'default'}>{r.isSystem ? 'System' : 'Custom'}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{r.description || 'Custom role'}</p>
                  <p className="text-[11px] text-primary font-medium">{r.permissions?.length || 0} module(s) permitted</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'email_logs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Recent outbound emails and error diagnostics (password resets, lead alerts, invoices).
            </p>
            <Button size="sm" onClick={() => testEmailMut.mutate()} disabled={testEmailMut.isPending}>
              {testEmailMut.isPending ? 'Testing...' : 'Send Test Email'}
            </Button>
          </div>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Time</th>
                    <th className="px-4 py-3 text-left">To</th>
                    <th className="px-4 py-3 text-left">Subject</th>
                    <th className="px-4 py-3 text-left">Channel</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Error / Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(emailLogs || []).map((log: { _id: string; createdAt: string; to: string; subject: string; channel: string; status: string; errorMessage?: string }) => (
                    <tr key={log._id}>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">{formatDateTimeIN(log.createdAt)}</td>
                      <td className="px-4 py-3 text-xs">{log.to}</td>
                      <td className="px-4 py-3 text-xs font-medium">{log.subject}</td>
                      <td className="px-4 py-3 text-xs uppercase">{log.channel}</td>
                      <td className="px-4 py-3">
                        <Badge variant={log.status === 'Sent' ? 'success' : log.status === 'Skipped' ? 'secondary' : 'destructive'}>
                          {log.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-destructive max-w-xs break-words">{log.errorMessage || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === 'audit' && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr><th className="px-4 py-3 text-left">Time</th><th className="px-4 py-3 text-left">User</th><th className="px-4 py-3 text-left">Module</th><th className="px-4 py-3 text-left">Action</th><th className="px-4 py-3 text-left">Status</th></tr>
              </thead>
              <tbody className="divide-y">
                {(auditLogs || []).map((log: { _id: string; createdAt: string; userEmail?: string; module: string; action: string; status: string }) => (
                  <tr key={log._id}>
                    <td className="px-4 py-3 text-xs">{formatDateTimeIN(log.createdAt)}</td>
                    <td className="px-4 py-3 text-xs">{log.userEmail || '-'}</td>
                    <td className="px-4 py-3 text-xs">{log.module}</td>
                    <td className="px-4 py-3 text-xs font-medium">{log.action}</td>
                    <td className="px-4 py-3"><Badge variant={log.status === 'SUCCESS' ? 'success' : 'destructive'}>{log.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </Card>
      )}

      {/* Add Sub-User Modal */}
      <Modal open={userModalOpen} onClose={() => setUserModalOpen(false)} title="Create Sub-User">
        <form onSubmit={(e) => { e.preventDefault(); createUserMut.mutate(); }} className="space-y-4">
          <div className="space-y-1"><Label>Full Name *</Label><Input required value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} /></div>
          <div className="space-y-1"><Label>Work Email *</Label><Input type="email" required value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} /></div>
          <div className="space-y-1"><Label>Password (min 8 chars) *</Label><Input type="password" minLength={8} required value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Assign Role *</Label>
              <Select required value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                <option value="">Select Role...</option>
                {(rolesData?.roles || []).map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1"><Label>Phone</Label><Input value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setUserModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createUserMut.isPending}>{createUserMut.isPending ? 'Creating...' : 'Create User'}</Button>
          </div>
        </form>
      </Modal>

      {/* Create Custom Role Modal */}
      <Modal open={roleModalOpen} onClose={() => setRoleModalOpen(false)} title="Create Custom Role" maxWidth="max-w-3xl">
        <form onSubmit={(e) => { e.preventDefault(); createRoleMut.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1"><Label>Role Name *</Label><Input required placeholder="e.g. Junior Sales Caller" value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} /></div>
            <div className="space-y-1"><Label>Description</Label><Input placeholder="What this role can access" value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} /></div>
          </div>
          <div className="max-h-72 overflow-auto border rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 border-b sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left">Module</th>
                  {['view', 'create', 'edit', 'delete', 'export', 'approve'].map((act) => (
                    <th key={act} className="px-2 py-2 text-center capitalize">{act}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {(rolesData?.modules || []).map((mod) => (
                  <tr key={mod}>
                    <td className="px-3 py-2 font-medium capitalize">{mod.replace('_', ' ')}</td>
                    {['view', 'create', 'edit', 'delete', 'export', 'approve'].map((act) => (
                      <td key={act} className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={(roleForm.permissions[mod] || []).includes(act)}
                          onChange={() => toggleRolePerm(mod, act)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRoleModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createRoleMut.isPending}>{createRoleMut.isPending ? 'Saving...' : 'Create Role'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
