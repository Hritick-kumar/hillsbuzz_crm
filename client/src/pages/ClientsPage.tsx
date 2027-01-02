import { Archive, ClientStatus, RevertLead, Trash, type Conversion } from '@/components/RecordActions';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Eye, UserPlus } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/empty-state';
import { formatINR, formatDateIN } from '@/lib/utils';
import { toast } from 'sonner';

const CLIENT_TYPES = ['Indian Client', 'International Client', 'Individual', 'Business', 'Agency', 'Enterprise'];

interface ClientRecord {
  _id: string;
  clientId: string;
  leadSource?: Conversion;
  name: string;
  primaryContactName: string;
  email: string;
  phone: string;
  country: string;
  gstin?: string;
  clientType: string;
  status: string;
}

export const ClientsPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [contactOpen, setContactOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    primaryContactName: '',
    email: '',
    phone: '',
    country: 'India',
    gstin: '',
    pan: '',
    clientType: 'Indian Client',
    status: 'Active',
    billingAddress: { line1: '', city: '', state: 'Uttarakhand', pincode: '', country: 'India' },
  });

  const [contactForm, setContactForm] = useState({
    name: '',
    designation: '',
    email: '',
    phone: '',
    isPrimary: false,
  });

  const { data: clientsResp, isLoading } = useQuery({
    queryKey: ['clients', search],
    queryFn: async () => (await api.get(`/clients?search=${encodeURIComponent(search)}&limit=100`)).data,
  });

  const { data: profileData } = useQuery({
    queryKey: ['client-profile', profileId],
    queryFn: async () => (await api.get(`/clients/${profileId}`)).data.data,
    enabled: Boolean(profileId),
  });

  const createMutation = useMutation({
    mutationFn: (payload: typeof form) => api.post('/clients', payload),
    onSuccess: () => {
      toast.success('Client created');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed';
      toast.error(msg);
    },
  });

  const addContactMutation = useMutation({
    mutationFn: (payload: typeof contactForm) => api.post(`/clients/${profileId}/contacts`, payload),
    onSuccess: () => {
      toast.success('Contact added');
      setContactOpen(false);
      qc.invalidateQueries({ queryKey: ['client-profile', profileId] });
    },
  });

  const clients: ClientRecord[] = clientsResp?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Clients & Contacts</h1>
          <p className="text-sm text-muted-foreground">Centralized client directory with 360-degree history</p>
        </div>
        <div className="flex gap-2"><Trash section="clients" />
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> Add Client
        </Button></div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search clients by name, ID, email, or GSTIN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="h-64 rounded-xl border bg-card animate-pulse" />
      ) : clients.length === 0 ? (
        <EmptyState title="No clients found" action={<Button onClick={() => setModalOpen(true)}>Add Client</Button>} />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Client</th>
                  <th className="px-4 py-3 text-left">Primary Contact</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">GSTIN / Country</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {clients.map((c) => (
                  <tr key={c._id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.clientId}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p>{c.primaryContactName}</p>
                      <p className="text-muted-foreground">{c.email} • {c.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{c.clientType}</td>
                    <td className="px-4 py-3 text-xs">{c.gstin || c.country}</td>
                    <td className="px-4 py-3"><ClientStatus id={c._id} name={c.name} status={c.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                      <Button variant="outline" size="sm" onClick={() => setProfileId(c._id)}>
                        <Eye className="h-3.5 w-3.5 mr-1" /> 360° View
                      </Button>
                      <RevertLead lead={c.leadSource} client={c._id} />
                      <Archive section="clients" id={c._id} name={c.name} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create Client Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add New Client">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(form);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div className="space-y-1">
            <Label>Company / Individual Name *</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Primary Contact Name *</Label>
            <Input required value={form.primaryContactName} onChange={(e) => setForm({ ...form, primaryContactName: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Email *</Label>
            <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Phone *</Label>
            <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Client Type</Label>
            <Select value={form.clientType} onChange={(e) => setForm({ ...form, clientType: e.target.value })}>
              {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Country</Label>
            <Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>GSTIN (Optional)</Label>
            <Input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>PAN (Optional)</Label>
            <Input value={form.pan} onChange={(e) => setForm({ ...form, pan: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>Create Client</Button>
          </div>
        </form>
      </Modal>

      {/* Client 360 Profile Modal */}
      <Modal
        open={Boolean(profileId)}
        onClose={() => setProfileId(null)}
        title={profileData?.client ? `${profileData.client.name} (${profileData.client.clientId})` : 'Client Profile'}
        maxWidth="max-w-4xl"
      >
        {profileData && (
          <div className="space-y-6 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/40 p-4 rounded-lg">
              <div><p className="text-xs text-muted-foreground">Email</p><p className="font-medium">{profileData.client.email}</p></div>
              <div><p className="text-xs text-muted-foreground">Phone</p><p className="font-medium">{profileData.client.phone}</p></div>
              <div><p className="text-xs text-muted-foreground">Type</p><p className="font-medium">{profileData.client.clientType}</p></div>
              <div><p className="text-xs text-muted-foreground">GSTIN</p><p className="font-medium">{profileData.client.gstin || '-'}</p></div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold">Contact Persons ({profileData.contacts?.length || 0})</h4>
                <Button size="sm" variant="outline" onClick={() => setContactOpen(true)}>
                  <UserPlus className="h-3.5 w-3.5 mr-1" /> Add Contact
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(profileData.contacts || []).map((ct: { _id: string; name: string; designation?: string; email: string; phone: string; isPrimary: boolean }) => (
                  <div key={ct._id} className="border rounded-lg p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{ct.name}</span>
                      {ct.isPrimary && <Badge>Primary</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{ct.designation || 'Contact'} • {ct.email} • {ct.phone}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border rounded-lg p-3">
                <h4 className="font-semibold mb-2">Projects ({profileData.projects?.length || 0})</h4>
                {(profileData.projects || []).map((p: { _id: string; projectId: string; name: string; status: string }) => (
                  <div key={p._id} className="flex justify-between py-1 border-b last:border-0 text-xs">
                    <span>{p.projectId} — {p.name}</span>
                    <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                  </div>
                ))}
              </div>
              <div className="border rounded-lg p-3">
                <h4 className="font-semibold mb-2">Invoices ({profileData.invoices?.length || 0})</h4>
                {(profileData.invoices || []).map((inv: { _id: string; invoiceNumber: string; grandTotal: number; status: string; invoiceDate: string }) => (
                  <div key={inv._id} className="flex justify-between py-1 border-b last:border-0 text-xs">
                    <span>{inv.invoiceNumber} ({formatDateIN(inv.invoiceDate)})</span>
                    <span className="font-medium">{formatINR(inv.grandTotal)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={contactOpen} onClose={() => setContactOpen(false)} title="Add Contact Person">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addContactMutation.mutate(contactForm);
          }}
          className="space-y-3"
        >
          <div><Label>Name *</Label><Input required value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} /></div>
          <div><Label>Designation</Label><Input value={contactForm.designation} onChange={(e) => setContactForm({ ...contactForm, designation: e.target.value })} /></div>
          <div><Label>Email *</Label><Input type="email" required value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} /></div>
          <div><Label>Phone *</Label><Input required value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setContactOpen(false)}>Cancel</Button>
            <Button type="submit">Add Contact</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
