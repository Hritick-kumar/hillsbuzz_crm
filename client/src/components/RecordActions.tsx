import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArchiveRestore, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/input';

type Section = 'leads' | 'clients' | 'deals';
export interface Conversion {
  _id: string;
  convertedClient?: string;
  convertedDeal?: string;
  isDeleted?: boolean;
}

interface Trashed {
  _id: string;
  clientId?: string;
  dealId?: string;
  leadId?: string;
  personName?: string;
  name?: string;
  title?: string;
  deletedAt?: string;
}

export function useRecordAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => {
      for (const key of ['clients', 'client-profile', 'deals', 'deals-forecast', 'leads', 'leads-analytics', 'dashboard', 'trash']) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
    },
    onError: (error: { response?: { data?: { message?: string } } }) =>
      toast.error(error.response?.data?.message || 'Update failed. Please try again.'),
  });
}

export function Trash({ section }: { section: Section }) {
  const { hasPermission } = useAuth();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const action = useRecordAction();
  const allowed = hasPermission(section, 'delete');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['trash', section, page],
    queryFn: async () => (await api.get('/' + section + '/trash', { params: { page, limit: 20 } })).data,
    enabled: allowed && open,
  });
  if (!allowed) return null;
  const rows: Trashed[] = data?.data || [];
  return <>
    <Button size="sm" variant="outline" onClick={() => { setPage(1); setOpen(true); }}>
      <Trash2 className="mr-1 h-4 w-4" /> Trash
    </Button>
    <Modal open={open} onClose={() => setOpen(false)} title="Trash"
      description={'Restore deleted ' + section + ' individually. Restoring a record does not convert a lead.'}>
      <div className="divide-y">
        {isLoading ? 'Loading…' : isError ? 'Could not load trash.' : !rows.length ? 'No deleted records.' : null}
        {rows.map(row => <div key={row._id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="break-words font-medium">{row.personName || row.title || row.name}</p>
            <p className="text-xs text-muted-foreground">{row.leadId || row.dealId || row.clientId}
              {row.deletedAt && ' · ' + new Date(row.deletedAt).toLocaleDateString('en-IN')}</p>
          </div>
          <Button size="sm" variant="outline" disabled={action.isPending}
            onClick={() => action.mutate(() => api.post('/' + section + '/' + row._id + '/restore'), {
              onSuccess: () => { toast.success('Record restored'); if (page > 1 && rows.length === 1) setPage(page - 1); },
            })}>
            <ArchiveRestore className="mr-1 h-4 w-4" /> Restore
          </Button>
        </div>)}
      </div>
      {(page > 1 || data?.meta?.totalPages > 1) && <div className="flex justify-between pt-4">
        <Button size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <Button size="sm" disabled={!data || page >= data.meta.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
    </Modal>
  </>;
}

export function Archive({ section, id, name }: { section: 'clients' | 'deals'; id: string; name: string }) {
  const { hasPermission } = useAuth();
  const action = useRecordAction();
  if (!hasPermission(section, 'delete')) return null;
  return <Button size="sm" variant="ghost" className="text-destructive" disabled={action.isPending}
    onClick={() => {
      if (!window.confirm('Move “' + name + '” to Trash? Linked records stay unchanged. You can restore this record later.')) return;
      action.mutate(() => api.delete('/' + section + '/' + id), { onSuccess: () => toast.success('Moved to Trash') });
    }}>
    <Trash2 className="mr-1 h-3.5 w-3.5" /> Move to Trash
  </Button>;
}

export function RevertLead({ lead, client, deal }: { lead?: Conversion; client?: string; deal?: string }) {
  const { hasPermission } = useAuth();
  const action = useRecordAction();
  if (!lead?.convertedClient || !lead.convertedDeal || lead.isDeleted ||
      (client && lead.convertedClient !== client) || (deal && lead.convertedDeal !== deal) ||
      !hasPermission('leads', 'edit') || !hasPermission('clients', 'delete') || !hasPermission('deals', 'delete')) return null;
  return <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => {
    if (!window.confirm('Reopen the original lead and move its converted client and deal to Trash? Lead notes and history will be kept.')) return;
    action.mutate(() => api.post('/leads/' + lead._id + '/revert', {
      client: lead.convertedClient, deal: lead.convertedDeal,
    }), { onSuccess: () => toast.success('Lead reopened. Client and deal moved to Trash.') });
  }}>
    <Undo2 className="mr-1 h-3.5 w-3.5" /> Revert to lead
  </Button>;
}

export function ClientStatus({ id, status, name }: { id: string; status: string; name: string }) {
  const { hasPermission } = useAuth();
  const action = useRecordAction();
  if (!hasPermission('clients', 'edit')) return <span>{status}</span>;
  return <Select className="min-w-28 text-xs" aria-label={'Status for ' + name} value={status}
    disabled={action.isPending} onChange={event => {
      const value = event.target.value;
      action.mutate(() => api.put('/clients/' + id, { status: value }), {
        onSuccess: () => toast.success('Client status updated'),
      });
    }}>
    {['Active', 'Inactive', 'On Hold', 'Churned'].map(value => <option key={value}>{value}</option>)}
  </Select>;
}
