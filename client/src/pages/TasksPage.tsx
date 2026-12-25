import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, LayoutGrid, List } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatDateIN } from '@/lib/utils';
import { toast } from 'sonner';

const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Testing', 'Completed', 'Blocked'];

interface TaskRecord {
  _id: string;
  taskId: string;
  title: string;
  project?: { _id: string; name: string };
  assignedTo?: { _id: string; fullName: string };
  status: string;
  priority: string;
  dueDate?: string;
}

export const TasksPage: React.FC = () => {
  const qc = useQueryClient();
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    project: '',
    assignedTo: '',
    priority: 'Medium',
    dueDate: '',
    estimatedHours: 4,
  });

  const { data: tasksResp } = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => (await api.get('/tasks?limit=200')).data,
  });

  const { data: projects } = useQuery({
    queryKey: ['projects-mini'],
    queryFn: async () => (await api.get('/projects?limit=100')).data.data,
  });

  const { data: employees } = useQuery({
    queryKey: ['employees-mini'],
    queryFn: async () => (await api.get('/hr/employees?limit=100')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload: typeof form) => api.post('/tasks', payload),
    onSuccess: () => {
      toast.success('Task created');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.put(`/tasks/${id}`, { status }),
    onSuccess: () => {
      toast.success('Task updated');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const tasks: TaskRecord[] = tasksResp?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-sm text-muted-foreground">Track sprint tasks, developer assignments, and deadlines</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border bg-card p-0.5">
            <button onClick={() => setView('kanban')} className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${view === 'kanban' ? 'bg-primary text-primary-foreground' : ''}`}>
              <LayoutGrid className="h-3.5 w-3.5" /> Board
            </button>
            <button onClick={() => setView('table')} className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${view === 'table' ? 'bg-primary text-primary-foreground' : ''}`}>
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Create Task
          </Button>
        </div>
      </div>

      {view === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {TASK_STATUSES.map((st) => {
            const colTasks = tasks.filter((t) => t.status === st);
            return (
              <div key={st} className="w-72 shrink-0 rounded-xl border bg-muted/30 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase">{st}</span>
                  <Badge variant="secondary">{colTasks.length}</Badge>
                </div>
                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <Card key={t._id} className="p-3 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-[11px] text-muted-foreground">{t.taskId}</span>
                        <Badge variant={statusVariant(t.priority)}>{t.priority}</Badge>
                      </div>
                      <p className="text-sm font-medium">{t.title}</p>
                      <p className="text-xs text-muted-foreground">{t.project?.name} • {t.assignedTo?.fullName || 'Unassigned'}</p>
                      <Select
                        className="h-7 text-xs"
                        value={t.status}
                        onChange={(e) => updateStatusMutation.mutate({ id: t._id, status: e.target.value })}
                      >
                        {TASK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </Select>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Task</th>
                  <th className="px-4 py-3 text-left">Project</th>
                  <th className="px-4 py-3 text-left">Assignee</th>
                  <th className="px-4 py-3 text-left">Priority</th>
                  <th className="px-4 py-3 text-left">Due Date</th>
                  <th className="px-4 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {tasks.map((t) => (
                  <tr key={t._id}>
                    <td className="px-4 py-3 font-medium">{t.taskId} — {t.title}</td>
                    <td className="px-4 py-3 text-xs">{t.project?.name}</td>
                    <td className="px-4 py-3 text-xs">{t.assignedTo?.fullName || 'Unassigned'}</td>
                    <td className="px-4 py-3"><Badge variant={statusVariant(t.priority)}>{t.priority}</Badge></td>
                    <td className="px-4 py-3 text-xs">{formatDateIN(t.dueDate)}</td>
                    <td className="px-4 py-3">
                      <Select
                        className="h-7 text-xs w-36"
                        value={t.status}
                        onChange={(e) => updateStatusMutation.mutate({ id: t._id, status: e.target.value })}
                      >
                        {TASK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Task">
        <form
          onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <Label>Task Title *</Label>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Project *</Label>
              <Select required value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>
                <option value="">Select Project...</option>
                {(projects || []).map((p: { _id: string; name: string }) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Assign To</Label>
              <Select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
                <option value="">Unassigned</option>
                {(employees || []).map((emp: { _id: string; fullName: string }) => <option key={emp._id} value={emp._id}>{emp.fullName}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Priority</Label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {['Low', 'Medium', 'High', 'Urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Due Date</Label>
              <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
