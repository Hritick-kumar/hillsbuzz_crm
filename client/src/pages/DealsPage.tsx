import { Archive, RevertLead, Trash, type Conversion } from '@/components/RecordActions';
import { useAuth } from '@/context/AuthContext';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, FolderPlus } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatINR } from '@/lib/utils';
import { toast } from 'sonner';

const STAGES = ['New Opportunity', 'Discovery', 'Requirement Gathering', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const SERVICES = ['Website Development', 'Web Application Development', 'Mobile Application Development', 'Custom Software Development', 'E-commerce Development', 'UI/UX Design', 'Backend and API Development', 'AI and Automation Solutions', 'IT Consulting', 'Website Maintenance and Technical Support'];

interface DealRecord {
  _id: string;
  dealId: string;
  title: string;
  value: number;
  probability: number;
  stage: string;
  serviceCategory: string;
  client?: { _id: string; name: string };
  assignedTo?: { _id: string; fullName: string };
  convertedProject?: string;
  lead?: Conversion;
}

export const DealsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    client: '',
    value: 0,
    serviceCategory: SERVICES[0],
    stage: 'New Opportunity',
    probability: 20,
    expectedClosingDate: '',
  });

  const { data: dealsResp } = useQuery({
    queryKey: ['deals'],
    queryFn: async () => (await api.get('/deals?limit=200')).data,
  });

  const { data: forecast } = useQuery({
    queryKey: ['deals-forecast'],
    queryFn: async () => (await api.get('/deals/forecast')).data.data,
  });

  const { data: clients } = useQuery({
    queryKey: ['clients-mini'],
    queryFn: async () => (await api.get('/clients?limit=100')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload: typeof form) => api.post('/deals', payload),
    onSuccess: () => {
      toast.success('Deal created');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['deals'] });
      qc.invalidateQueries({ queryKey: ['deals-forecast'] });
    },
  });

  const updateStageMutation = useMutation({
    onError: () => toast.error('Could not update the deal stage.'),
    mutationFn: ({ id, stage }: { id: string; stage: string }) => api.put(`/deals/${id}`, { stage }),
    onSuccess: () => {
      toast.success('Deal stage updated');
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['deals'] });
      qc.invalidateQueries({ queryKey: ['deals-forecast'] });
    },
  });

  const convertProjectMutation = useMutation({
    mutationFn: (id: string) => api.post(`/deals/${id}/convert-to-project`, {}),
    onSuccess: () => {
      toast.success('Project created from deal!');
      qc.invalidateQueries({ queryKey: ['deals'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed';
      toast.error(msg);
    },
  });

  const deals: DealRecord[] = dealsResp?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Sales & Deals Pipeline</h1>
          <p className="text-sm text-muted-foreground">Track opportunities, forecasts, and deal conversions</p>
        </div>
        <div className="flex gap-2"><Trash section="deals" />
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> Create Deal
        </Button></div>
      </div>

      {/* Forecasting Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Active Pipeline</p>
            <p className="text-2xl font-bold mt-1">{formatINR(forecast?.totalPipeline)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Weighted Forecast</p>
            <p className="text-2xl font-bold mt-1 text-blue-600">{formatINR(forecast?.weightedForecast)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Won Revenue</p>
            <p className="text-2xl font-bold mt-1 text-emerald-600">{formatINR(forecast?.wonRevenue)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Kanban Board */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const stageDeals = deals.filter((d) => d.stage === stage);
          return (
            <div key={stage} className="w-72 shrink-0 rounded-xl border bg-muted/30 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase">{stage}</span>
                <Badge variant="secondary">{stageDeals.length}</Badge>
              </div>
              <div className="space-y-2.5">
                {stageDeals.map((d) => (
                  <Card key={d._id} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold leading-snug">{d.title}</p>
                        <p className="text-xs text-muted-foreground">{d.client?.name || 'No client linked'}</p>
                      </div>
                      <Badge variant={statusVariant(d.stage)}>{d.probability}%</Badge>
                    </div>
                    <p className="text-sm font-bold text-primary">{formatINR(d.value)}</p>
                    <label className="block text-xs font-medium">Deal stage
                    <Select
                      disabled={!hasPermission('deals', 'edit') || updateStageMutation.isPending}
                      className="mt-1 h-9 text-sm"
                      value={d.stage}
                      onChange={(e) => updateStageMutation.mutate({ id: d._id, stage: e.target.value })}
                    >
                      {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </Select></label>
                    <div className="flex flex-wrap gap-1">
                      <RevertLead lead={d.lead} deal={d._id} />
                      <Archive section="deals" id={d._id} name={d.title} />
                    </div>
                    {d.client && !d.convertedProject && d.stage === 'Won' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full h-7 text-xs"
                        onClick={() => convertProjectMutation.mutate(d._id)}
                      >
                        <FolderPlus className="h-3.5 w-3.5 mr-1" /> Create Project
                      </Button>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create New Deal">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(form);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div className="sm:col-span-2 space-y-1">
            <Label>Deal Title *</Label>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Client</Label>
            <Select value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
              <option value="">Select Client...</option>
              {(clients || []).map((c: { _id: string; name: string }) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Service Category *</Label>
            <Select value={form.serviceCategory} onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })}>
              {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Deal Value (INR) *</Label>
            <Input type="number" min={0} required value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label>Probability (%)</Label>
            <Input type="number" min={0} max={100} value={form.probability} onChange={(e) => setForm({ ...form, probability: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Deal</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
