import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Eye, Clock } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input, Select, Label, Textarea } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatINR, formatDateIN } from '@/lib/utils';
import { toast } from 'sonner';

const PROJECT_STATUSES = ['Planning', 'Requirement Gathering', 'In Progress', 'On Hold', 'Testing', 'Client Review', 'Completed', 'Cancelled'];
const SERVICES = ['Website Development', 'Web Application Development', 'Mobile Application Development', 'Custom Software Development', 'E-commerce Development', 'UI/UX Design', 'Backend and API Development', 'AI and Automation Solutions', 'IT Consulting', 'Website Maintenance and Technical Support'];

interface ProjectRecord {
  _id: string;
  projectId: string;
  name: string;
  client?: { _id: string; name: string };
  serviceType: string;
  projectManager?: { _id: string; fullName: string };
  deadline?: string;
  projectValue: number;
  status: string;
  priority: string;
  progress: number;
}

export const ProjectsPage: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'tasks' | 'milestones' | 'team' | 'files' | 'timelogs' | 'discussions' | 'payments' | 'activity'>('overview');
  const [discMsg, setDiscMsg] = useState('');
  const [timeForm, setTimeForm] = useState({ hours: 2, description: '' });
  const [msForm, setMsForm] = useState({ title: '', dueDate: '', amount: 0 });

  const [form, setForm] = useState({
    name: '',
    client: '',
    serviceType: SERVICES[0],
    projectManager: '',
    deadline: '',
    projectValue: 0,
    budget: 0,
    priority: 'Medium',
    description: '',
    createDefaultTasks: true,
  });

  const { data: projectsResp } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => (await api.get('/projects?limit=100')).data,
  });

  const { data: clients } = useQuery({
    queryKey: ['clients-mini'],
    queryFn: async () => (await api.get('/clients?limit=100')).data.data,
  });

  const { data: employees } = useQuery({
    queryKey: ['employees-mini'],
    queryFn: async () => (await api.get('/hr/employees?limit=100')).data.data,
  });

  const { data: detailData } = useQuery({
    queryKey: ['project-detail', detailId],
    queryFn: async () => (await api.get(`/projects/${detailId}`)).data.data,
    enabled: Boolean(detailId),
  });

  const createMutation = useMutation({
    mutationFn: (payload: typeof form) => api.post('/projects', payload),
    onSuccess: () => {
      toast.success('Project created');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.put(`/projects/${id}`, { status }),
    onSuccess: () => {
      toast.success('Project status updated');
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['project-detail', detailId] });
    },
  });

  const addDiscMutation = useMutation({
    mutationFn: () => api.post(`/projects/${detailId}/discussions`, { message: discMsg }),
    onSuccess: () => {
      setDiscMsg('');
      qc.invalidateQueries({ queryKey: ['project-detail', detailId] });
    },
  });

  const addTimeMutation = useMutation({
    mutationFn: () => api.post(`/projects/${detailId}/timelogs`, timeForm),
    onSuccess: () => {
      toast.success('Time log added');
      setTimeForm({ hours: 2, description: '' });
      qc.invalidateQueries({ queryKey: ['project-detail', detailId] });
    },
  });

  const addMilestoneMutation = useMutation({
    mutationFn: () => api.post(`/projects/${detailId}/milestones`, msForm),
    onSuccess: () => {
      toast.success('Milestone added');
      setMsForm({ title: '', dueDate: '', amount: 0 });
      qc.invalidateQueries({ queryKey: ['project-detail', detailId] });
    },
  });

  const projects: ProjectRecord[] = projectsResp?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-sm text-muted-foreground">Manage software delivery, milestones, time logs, and team progress</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> New Project
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => (
          <Card key={p._id} className="hover:border-primary/50 transition-colors">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">{p.projectId}</p>
                  <h3 className="font-semibold text-base">{p.name}</h3>
                  <p className="text-xs text-muted-foreground">{p.client?.name}</p>
                </div>
                <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium">{p.progress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-primary transition-all" style={{ width: `${p.progress}%` }} />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                <span>Value: <strong className="text-foreground">{formatINR(p.projectValue)}</strong></span>
                <span>Due: {formatDateIN(p.deadline)}</span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t">
                <Select
                  className="h-8 text-xs"
                  value={p.status}
                  onChange={(e) => updateStatusMutation.mutate({ id: p._id, status: e.target.value })}
                >
                  {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
                <Button variant="outline" size="sm" onClick={() => { setDetailId(p._id); setActiveTab('overview'); }}>
                  <Eye className="h-3.5 w-3.5 mr-1" /> Open
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create Project Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Project">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(form);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div className="sm:col-span-2 space-y-1">
            <Label>Project Name *</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Client *</Label>
            <Select required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
              <option value="">Select Client...</option>
              {(clients || []).map((c: { _id: string; name: string }) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Service Type *</Label>
            <Select value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })}>
              {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Project Manager</Label>
            <Select value={form.projectManager} onChange={(e) => setForm({ ...form, projectManager: e.target.value })}>
              <option value="">Select PM...</option>
              {(employees || []).map((emp: { _id: string; fullName: string }) => <option key={emp._id} value={emp._id}>{emp.fullName}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Deadline</Label>
            <Input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Project Value (INR)</Label>
            <Input type="number" min={0} value={form.projectValue} onChange={(e) => setForm({ ...form, projectValue: Number(e.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label>Budget (INR)</Label>
            <Input type="number" min={0} value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label>Description</Label>
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Project</Button>
          </div>
        </form>
      </Modal>

      {/* Project 9-Tab Detail Modal */}
      <Modal
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title={detailData?.project ? `${detailData.project.projectId} — ${detailData.project.name}` : 'Project Detail'}
        maxWidth="max-w-5xl"
      >
        {detailData && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-1 border-b pb-2">
              {(['overview', 'tasks', 'milestones', 'team', 'files', 'timelogs', 'discussions', 'payments', 'activity'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
                    activeTab === tab ? 'bg-primary text-primary-foreground' : 'hover:bg-accent text-muted-foreground'
                  }`}
                >
                  {tab === 'timelogs' ? 'Time Logs' : tab}
                </button>
              ))}
            </div>

            {activeTab === 'overview' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-muted/40 p-4 rounded-lg">
                <div><p className="text-xs text-muted-foreground">Client</p><p className="font-medium">{detailData.project.client?.name}</p></div>
                <div><p className="text-xs text-muted-foreground">Service</p><p className="font-medium">{detailData.project.serviceType}</p></div>
                <div><p className="text-xs text-muted-foreground">Value</p><p className="font-medium">{formatINR(detailData.project.projectValue)}</p></div>
                <div><p className="text-xs text-muted-foreground">Deadline</p><p className="font-medium">{formatDateIN(detailData.project.deadline)}</p></div>
                <div className="col-span-2 sm:col-span-4"><p className="text-xs text-muted-foreground">Description</p><p>{detailData.project.description || '-'}</p></div>
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="space-y-2">
                {(detailData.tasks || []).map((t: { _id: string; taskId: string; title: string; status: string; priority: string }) => (
                  <div key={t._id} className="flex items-center justify-between border rounded-lg p-2.5">
                    <span><strong>{t.taskId}</strong> — {t.title}</span>
                    <Badge variant={statusVariant(t.status)}>{t.status}</Badge>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'milestones' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => { e.preventDefault(); addMilestoneMutation.mutate(); }}
                  className="flex flex-wrap gap-2"
                >
                  <Input className="flex-1" placeholder="Milestone title" required value={msForm.title} onChange={(e) => setMsForm({ ...msForm, title: e.target.value })} />
                  <Input className="w-40" type="date" value={msForm.dueDate} onChange={(e) => setMsForm({ ...msForm, dueDate: e.target.value })} />
                  <Button type="submit" size="sm">Add Milestone</Button>
                </form>
                {(detailData.milestones || []).map((m: { _id: string; title: string; dueDate?: string; status: string }) => (
                  <div key={m._id} className="flex items-center justify-between border rounded-lg p-2.5">
                    <span>{m.title} ({formatDateIN(m.dueDate)})</span>
                    <Badge variant={statusVariant(m.status)}>{m.status}</Badge>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'team' && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Project Manager: <strong>{detailData.project.projectManager?.fullName || 'Unassigned'}</strong></p>
                {(detailData.project.assignedEmployees || []).map((e: { _id: string; employeeId: string; fullName: string; designation: string }) => (
                  <div key={e._id} className="border rounded-lg p-2.5 flex justify-between">
                    <span>{e.fullName} ({e.employeeId})</span>
                    <span className="text-xs text-muted-foreground">{e.designation}</span>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'files' && (
              <div className="space-y-2">
                {(detailData.files || []).length === 0 ? <p className="text-muted-foreground text-xs">No files attached to this project.</p> :
                  detailData.files.map((f: { _id: string; title: string; originalName: string }) => (
                    <div key={f._id} className="border rounded-lg p-2.5">{f.title} ({f.originalName})</div>
                  ))}
              </div>
            )}

            {activeTab === 'timelogs' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => { e.preventDefault(); addTimeMutation.mutate(); }}
                  className="flex flex-wrap gap-2"
                >
                  <Input className="w-24" type="number" step="0.5" min="0.5" value={timeForm.hours} onChange={(e) => setTimeForm({ ...timeForm, hours: Number(e.target.value) })} />
                  <Input className="flex-1" placeholder="Work log description..." required value={timeForm.description} onChange={(e) => setTimeForm({ ...timeForm, description: e.target.value })} />
                  <Button type="submit" size="sm"><Clock className="h-3.5 w-3.5 mr-1" /> Log Time</Button>
                </form>
                {(detailData.timeLogs || []).map((tl: { _id: string; hours: number; description?: string; date: string; employee?: { fullName: string } }) => (
                  <div key={tl._id} className="flex justify-between border rounded-lg p-2.5 text-xs">
                    <span><strong>{tl.hours}h</strong> — {tl.description} ({tl.employee?.fullName || 'Member'})</span>
                    <span className="text-muted-foreground">{formatDateIN(tl.date)}</span>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'discussions' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => { e.preventDefault(); if (discMsg.trim()) addDiscMutation.mutate(); }}
                  className="flex gap-2"
                >
                  <Input placeholder="Post an internal update or discussion note..." value={discMsg} onChange={(e) => setDiscMsg(e.target.value)} />
                  <Button type="submit" size="sm">Post</Button>
                </form>
                {(detailData.project.discussions || []).map((d: { _id: string; message: string; author?: { name: string }; createdAt: string }) => (
                  <div key={d._id} className="border rounded-lg p-3">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <strong>{d.author?.name || 'User'}</strong>
                      <span>{formatDateIN(d.createdAt)}</span>
                    </div>
                    <p>{d.message}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'payments' && (
              <div className="space-y-2">
                {(detailData.payments || []).length === 0 ? <p className="text-muted-foreground text-xs">No payments recorded for this project.</p> :
                  detailData.payments.map((pay: { _id: string; receiptNumber: string; amount: number; paymentDate: string }) => (
                    <div key={pay._id} className="flex justify-between border rounded-lg p-2.5">
                      <span>{pay.receiptNumber} ({formatDateIN(pay.paymentDate)})</span>
                      <span className="font-semibold text-emerald-600">{formatINR(pay.amount)}</span>
                    </div>
                  ))}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="space-y-2">
                {(detailData.activities || []).map((a: { _id: string; description: string; createdAt: string }) => (
                  <div key={a._id} className="border-b pb-2 text-xs">
                    <p>{a.description}</p>
                    <p className="text-muted-foreground">{formatDateIN(a.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
