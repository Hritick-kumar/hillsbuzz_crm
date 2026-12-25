import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, FileDown, Mail, IndianRupee, Check, X, Trash2 } from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input, Select, Label, Textarea } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatINR, formatDateIN } from '@/lib/utils';
import { toast } from 'sonner';

const EXPENSE_CATEGORIES = [
  'Software Subscriptions',
  'Hosting and Domains',
  'Marketing',
  'Employee Expenses',
  'Office Expenses',
  'Travel',
  'Hardware',
  'Internet',
  'Professional Fees',
  'Other Expenses',
];

// --- FINANCE & PAYMENTS ---
export const FinancePage: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    amount: 0,
    incomeType: 'Client Payment',
    paymentMethod: 'Bank Transfer',
    client: '',
    invoice: '',
    referenceNumber: '',
    notes: '',
  });

  const { data: summary } = useQuery({
    queryKey: ['finance-summary'],
    queryFn: async () => (await api.get('/finance/summary')).data.data,
  });

  const { data: paymentsResp } = useQuery({
    queryKey: ['payments'],
    queryFn: async () => (await api.get('/finance/payments?limit=100')).data,
  });

  const { data: clients } = useQuery({
    queryKey: ['clients-mini'],
    queryFn: async () => (await api.get('/clients?limit=100')).data.data,
  });

  const { data: invoicesResp } = useQuery({
    queryKey: ['invoices-mini'],
    queryFn: async () => (await api.get('/invoices?limit=100')).data,
  });

  const recordMut = useMutation({
    mutationFn: () => api.post('/finance/payments', form),
    onSuccess: () => {
      toast.success('Payment recorded');
      setModalOpen(false);
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['finance-summary'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed'),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Finance & Payments</h1>
          <p className="text-sm text-muted-foreground">Track client payments, cash flow, and profit/loss overview</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> Record Payment</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Income</p><p className="text-2xl font-bold text-emerald-600 mt-1">{formatINR(summary?.totalIncome)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Expenses</p><p className="text-2xl font-bold text-amber-600 mt-1">{formatINR(summary?.totalExpenses)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Net Profit / Loss</p><p className="text-2xl font-bold mt-1">{formatINR(summary?.netProfitLoss)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Director-Paid Expenses</p><p className="text-2xl font-bold text-blue-600 mt-1">{formatINR(summary?.directorPaidExpenses)}</p></CardContent></Card>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Receipt #</th>
                <th className="px-4 py-3 text-left">Client / Invoice</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Method</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(paymentsResp?.data || []).map((p: { _id: string; receiptNumber: string; client?: { name: string }; invoice?: { invoiceNumber: string }; incomeType: string; paymentMethod: string; paymentDate: string; amount: number }) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-medium">{p.receiptNumber}</td>
                  <td className="px-4 py-3 text-xs">{p.client?.name || '-'} {p.invoice?.invoiceNumber ? `(${p.invoice.invoiceNumber})` : ''}</td>
                  <td className="px-4 py-3 text-xs">{p.incomeType}</td>
                  <td className="px-4 py-3 text-xs">{p.paymentMethod}</td>
                  <td className="px-4 py-3 text-xs">{formatDateIN(p.paymentDate)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-600">{formatINR(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Payment">
        <form onSubmit={(e) => { e.preventDefault(); recordMut.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Amount (INR) *</Label>
              <Input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
            </div>
            <div className="space-y-1">
              <Label>Payment Method</Label>
              <Select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                {['Bank Transfer', 'UPI', 'Cash', 'Payment Gateway', 'Other'].map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Client</Label>
              <Select value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
                <option value="">Select Client...</option>
                {(clients || []).map((c: { _id: string; name: string }) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Link Invoice (Optional)</Label>
              <Select value={form.invoice} onChange={(e) => setForm({ ...form, invoice: e.target.value })}>
                <option value="">None / Advance</option>
                {(invoicesResp?.data || []).filter((i: { outstandingAmount: number }) => i.outstandingAmount > 0).map((i: { _id: string; invoiceNumber: string; outstandingAmount: number }) => (
                  <option key={i._id} value={i._id}>{i.invoiceNumber} (Due: {formatINR(i.outstandingAmount)})</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1"><Label>Reference / UTR Number</Label><Input value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">Record Payment</Button></div>
        </form>
      </Modal>
    </div>
  );
};

// --- EXPENSES & REIMBURSEMENTS ---
export const ExpensesPage: React.FC = () => {
  const qc = useQueryClient();
  const { hasPermission } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: EXPENSE_CATEGORIES[0],
    amount: 0,
    paidByType: 'Company',
    paidByName: '',
    paymentMethod: 'Bank Transfer',
    vendor: '',
  });

  const { data: expResp } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => (await api.get('/finance/expenses?limit=100')).data,
  });

  const createMut = useMutation({
    mutationFn: () => api.post('/finance/expenses', form),
    onSuccess: () => { toast.success('Expense recorded'); setModalOpen(false); qc.invalidateQueries({ queryKey: ['expenses'] }); },
  });

  const decideMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Approved' | 'Rejected' }) => api.patch(`/finance/expenses/${id}/decision`, { status }),
    onSuccess: () => { toast.success('Expense status updated'); qc.invalidateQueries({ queryKey: ['expenses'] }); },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Expenses</h1>
          <p className="text-sm text-muted-foreground">Track company-paid and director-paid business expenses</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add Expense</Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">ID & Title</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-left">Paid By</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Amount</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(expResp?.data || []).map((e: { _id: string; expenseId: string; title: string; category: string; paidByType: string; paidByName?: string; expenseDate: string; amount: number; status: string }) => (
                <tr key={e._id}>
                  <td className="px-4 py-3"><p className="font-medium">{e.title}</p><p className="text-xs text-muted-foreground">{e.expenseId}</p></td>
                  <td className="px-4 py-3 text-xs">{e.category}</td>
                  <td className="px-4 py-3 text-xs">{e.paidByType} {e.paidByName ? `(${e.paidByName})` : ''}</td>
                  <td className="px-4 py-3 text-xs">{formatDateIN(e.expenseDate)}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(e.amount)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(e.status)}>{e.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-1">
                    {e.status === 'Pending' && hasPermission('expenses', 'approve') && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => decideMut.mutate({ id: e._id, status: 'Approved' })}><Check className="h-3.5 w-3.5 text-emerald-600" /></Button>
                        <Button size="sm" variant="outline" onClick={() => decideMut.mutate({ id: e._id, status: 'Rejected' })}><X className="h-3.5 w-3.5 text-red-600" /></Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Business Expense">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="space-y-4">
          <div className="space-y-1"><Label>Title *</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div className="space-y-1"><Label>Amount (INR) *</Label><Input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></div>
            <div className="space-y-1">
              <Label>Paid By</Label>
              <Select value={form.paidByType} onChange={(e) => setForm({ ...form, paidByType: e.target.value })}>
                <option value="Company">Company Account</option>
                <option value="Director">Director Paid</option>
              </Select>
            </div>
            <div className="space-y-1"><Label>Vendor</Label><Input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">Save Expense</Button></div>
        </form>
      </Modal>
    </div>
  );
};

// --- INVOICES & GST ---
export const InvoicesPage: React.FC = () => {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    client: '',
    invoiceType: 'Tax Invoice',
    taxType: 'INTRA_STATE',
    dueDate: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
    placeOfSupply: 'Uttarakhand (05)',
    termsAndConditions: 'Payment due within 15 days.',
    items: [{ description: 'Software Development Services', hsnSac: '998314', quantity: 1, unitPrice: 50000, discountPercent: 0, gstRate: 18 }],
  });

  const { data: invResp } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => (await api.get('/invoices?limit=100')).data,
  });

  const { data: clients } = useQuery({
    queryKey: ['clients-mini'],
    queryFn: async () => (await api.get('/clients?limit=100')).data.data,
  });

  const createMut = useMutation({
    mutationFn: () => api.post('/invoices', form),
    onSuccess: () => { toast.success('Invoice created'); setModalOpen(false); qc.invalidateQueries({ queryKey: ['invoices'] }); },
    onError: (err: unknown) => toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error'),
  });

  const sendEmailMut = useMutation({
    mutationFn: (id: string) => api.post(`/invoices/${id}/send-email`, {}),
    onSuccess: (res) => { toast.info(res.data.message); qc.invalidateQueries({ queryKey: ['invoices'] }); },
  });

  const downloadPDF = async (id: string, num: string) => {
    const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${num}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Invoices & GST</h1>
          <p className="text-sm text-muted-foreground">Indian GST Tax Invoices, Commercial Invoices, Proforma, PDF & Payment Tracking</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="h-4 w-4 mr-1" /> Create Invoice</Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Invoice #</th>
                <th className="px-4 py-3 text-left">Client</th>
                <th className="px-4 py-3 text-left">Type / Tax</th>
                <th className="px-4 py-3 text-left">Due Date</th>
                <th className="px-4 py-3 text-left">Total</th>
                <th className="px-4 py-3 text-left">Outstanding</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(invResp?.data || []).map((inv: { _id: string; invoiceNumber: string; invoiceType: string; taxType: string; client?: { name: string }; dueDate: string; grandTotal: number; outstandingAmount: number; status: string }) => (
                <tr key={inv._id}>
                  <td className="px-4 py-3 font-medium">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 text-xs">{inv.client?.name}</td>
                  <td className="px-4 py-3 text-xs">{inv.invoiceType} • {inv.taxType}</td>
                  <td className="px-4 py-3 text-xs">{formatDateIN(inv.dueDate)}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(inv.grandTotal)}</td>
                  <td className="px-4 py-3 text-xs font-medium text-amber-600">{formatINR(inv.outstandingAmount)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(inv.status)}>{inv.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-1">
                    <Button variant="ghost" size="sm" onClick={() => downloadPDF(inv._id, inv.invoiceNumber)} title="Download PDF"><FileDown className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => sendEmailMut.mutate(inv._id)} title="Email Invoice"><Mail className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create GST / Commercial Invoice" maxWidth="max-w-3xl">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Client *</Label>
              <Select required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })}>
                <option value="">Select Client...</option>
                {(clients || []).map((c: { _id: string; name: string }) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Invoice Type</Label>
              <Select value={form.invoiceType} onChange={(e) => setForm({ ...form, invoiceType: e.target.value })}>
                {['Tax Invoice', 'Commercial Invoice', 'Proforma Invoice', 'Credit Note', 'Debit Note'].map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>GST Tax Rule</Label>
              <Select value={form.taxType} onChange={(e) => setForm({ ...form, taxType: e.target.value })}>
                <option value="INTRA_STATE">Intra-State (CGST + SGST)</option>
                <option value="INTER_STATE">Inter-State (IGST)</option>
                <option value="ZERO_RATED">Zero-Rated / Export</option>
                <option value="EXEMPT">GST Exempt</option>
                <option value="NON_GST">Non-GST Commercial</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Due Date *</Label>
              <Input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Line Items (Server-side GST Validated)</Label>
              <Button type="button" variant="outline" size="sm" onClick={() => setForm({ ...form, items: [...form.items, { description: '', hsnSac: '998314', quantity: 1, unitPrice: 0, discountPercent: 0, gstRate: 18 }] })}>+ Add Item</Button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <Input className="col-span-5" placeholder="Service description" required value={item.description} onChange={(e) => { const n = [...form.items]; n[idx].description = e.target.value; setForm({ ...form, items: n }); }} />
                <Input className="col-span-2" type="number" min={1} value={item.quantity} onChange={(e) => { const n = [...form.items]; n[idx].quantity = Number(e.target.value); setForm({ ...form, items: n }); }} />
                <Input className="col-span-2" type="number" min={0} value={item.unitPrice} onChange={(e) => { const n = [...form.items]; n[idx].unitPrice = Number(e.target.value); setForm({ ...form, items: n }); }} />
                <Input className="col-span-2" type="number" min={0} max={28} value={item.gstRate} onChange={(e) => { const n = [...form.items]; n[idx].gstRate = Number(e.target.value); setForm({ ...form, items: n }); }} />
                <button type="button" className="col-span-1 text-destructive flex justify-center" onClick={() => { if (form.items.length > 1) setForm({ ...form, items: form.items.filter((_, i) => i !== idx) }); }}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-1"><Label>Terms & Conditions</Label><Textarea value={form.termsAndConditions} onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })} /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit"><IndianRupee className="h-4 w-4 mr-1" /> Create Invoice</Button></div>
        </form>
      </Modal>
    </div>
  );
};
