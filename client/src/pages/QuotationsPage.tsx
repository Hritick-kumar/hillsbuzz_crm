import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, FileDown, Mail, ArrowRightCircle, Trash2 } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input, Select, Label, Textarea } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatINR, formatDateIN } from '@/lib/utils';
import { toast } from 'sonner';

interface QuotationRecord {
  _id: string;
  quotationNumber: string;
  title: string;
  client?: { _id: string; name: string; email: string };
  grandTotal: number;
  taxType: string;
  validityDate: string;
  status: string;
  convertedProject?: string;
  convertedInvoice?: string;
}

export const QuotationsPage: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    client: '',
    title: '',
    serviceDescription: '',
    taxType: 'INTRA_STATE',
    validityDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    termsAndConditions: '50% advance upon acceptance, 50% on delivery.',
    items: [{ description: 'Software Development Service', hsnSac: '998314', quantity: 1, unitPrice: 50000, discountPercent: 0, gstRate: 18 }],
  });

  const { data: qtnResp } = useQuery({
    queryKey: ['quotations'],
    queryFn: async () => (await api.get('/quotations?limit=100')).data,
  });

  const { data: clients } = useQuery({
    queryKey: ['clients-mini'],
    queryFn: async () => (await api.get('/clients?limit=100')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload: typeof form) => api.post('/quotations', payload),
    onSuccess: () => {
      toast.success('Quotation created');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed';
      toast.error(msg);
    },
  });

  const convertMutation = useMutation({
    mutationFn: (id: string) => api.post(`/quotations/${id}/convert`, { createProject: true, createInvoice: true }),
    onSuccess: () => {
      toast.success('Converted to Project & Draft Invoice!');
      qc.invalidateQueries({ queryKey: ['quotations'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  const sendEmailMutation = useMutation({
    mutationFn: (id: string) => api.post(`/quotations/${id}/send-email`, {}),
    onSuccess: (res) => {
      toast.info(res.data.message);
      qc.invalidateQueries({ queryKey: ['quotations'] });
    },
  });

  const downloadPDF = async (id: string, num: string) => {
    const res = await api.get(`/quotations/${id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${num}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const quotations: QuotationRecord[] = qtnResp?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Quotations & Proposals</h1>
          <p className="text-sm text-muted-foreground">Create GST-compliant quotations, export PDFs, and convert accepted quotes</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> New Quotation
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Quotation #</th>
                <th className="px-4 py-3 text-left">Client & Title</th>
                <th className="px-4 py-3 text-left">Valid Until</th>
                <th className="px-4 py-3 text-left">Grand Total</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {quotations.map((q) => (
                <tr key={q._id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{q.quotationNumber}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{q.title}</p>
                    <p className="text-xs text-muted-foreground">{q.client?.name}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{formatDateIN(q.validityDate)}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(q.grandTotal)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(q.status)}>{q.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-1">
                    <Button variant="ghost" size="sm" onClick={() => downloadPDF(q._id, q.quotationNumber)} title="Download PDF">
                      <FileDown className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => sendEmailMutation.mutate(q._id)} title="Email Quotation">
                      <Mail className="h-4 w-4" />
                    </Button>
                    {!q.convertedInvoice && (
                      <Button variant="outline" size="sm" onClick={() => convertMutation.mutate(q._id)}>
                        <ArrowRightCircle className="h-3.5 w-3.5 mr-1" /> Convert
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Quotation" maxWidth="max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(form);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Client *</Label>
              <Select required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
                <option value="">Select Client...</option>
                {(clients || []).map((c: { _id: string; name: string }) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Tax Rule</Label>
              <Select value={form.taxType} onChange={(e) => setForm({ ...form, taxType: e.target.value })}>
                <option value="INTRA_STATE">Intra-State (CGST + SGST)</option>
                <option value="INTER_STATE">Inter-State (IGST)</option>
                <option value="ZERO_RATED">Zero-Rated / Export</option>
                <option value="EXEMPT">GST Exempt</option>
                <option value="NON_GST">Non-GST Commercial</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Proposal Title *</Label>
              <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Valid Until *</Label>
              <Input type="date" required value={form.validityDate} onChange={(e) => setForm({ ...form, validityDate: e.target.value })} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Line Items</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { description: '', hsnSac: '998314', quantity: 1, unitPrice: 0, discountPercent: 0, gstRate: 18 }],
                  })
                }
              >
                + Add Item
              </Button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <Input
                  className="col-span-5"
                  placeholder="Description"
                  required
                  value={item.description}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].description = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                />
                <Input
                  className="col-span-2"
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].quantity = Number(e.target.value);
                    setForm({ ...form, items: next });
                  }}
                />
                <Input
                  className="col-span-2"
                  type="number"
                  min={0}
                  placeholder="Rate"
                  value={item.unitPrice}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].unitPrice = Number(e.target.value);
                    setForm({ ...form, items: next });
                  }}
                />
                <Input
                  className="col-span-2"
                  type="number"
                  min={0}
                  max={28}
                  placeholder="GST%"
                  value={item.gstRate}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].gstRate = Number(e.target.value);
                    setForm({ ...form, items: next });
                  }}
                />
                <button
                  type="button"
                  className="col-span-1 text-destructive flex justify-center"
                  onClick={() => {
                    if (form.items.length > 1) {
                      setForm({ ...form, items: form.items.filter((_, i) => i !== idx) });
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <Label>Terms & Conditions</Label>
            <Textarea value={form.termsAndConditions} onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>Create Quotation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
