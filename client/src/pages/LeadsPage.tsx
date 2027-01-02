import { RevertLead, Trash } from '@/components/RecordActions';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Download, Upload, LayoutGrid, List, ArrowRightCircle, MessageSquare, Trash2, Send, RotateCcw } from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input, Select, Label, Textarea } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/empty-state';
import { formatINR, formatDateIN } from '@/lib/utils';
import { toast } from 'sonner';

const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'Not Interested', 'Not on WhatsApp'];
const LEAD_SOURCES = ['Website', 'Google Business', 'LinkedIn', 'Facebook', 'Instagram', 'WhatsApp', 'Cold Email', 'Referral', 'Freelancing Platforms', 'Other'];
const SERVICES = ['Website Development', 'Web Application Development', 'Mobile Application Development', 'Custom Software Development', 'E-commerce Development', 'UI/UX Design', 'Backend and API Development', 'AI and Automation Solutions', 'IT Consulting', 'Website Maintenance and Technical Support'];

interface LeadRecord {
  _id: string;
  leadId: string;
  personName: string;
  companyName?: string;
  email?: string;
  phone: string;
  whatsapp?: string;
  country: string;
  city?: string;
  requiredService: string;
  estimatedBudget: number;
  source: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: string;
  nextFollowUpDate?: string;
  createdAt?: string;
  deletedAt?: string;
  assignedTo?: { _id: string; fullName: string };
  convertedClient?: string;
  convertedDeal?: string;
  notes?: Array<{
    _id?: string;
    content: string;
    createdBy?: { name?: string; email?: string } | string;
    createdAt?: string;
  }>;
}

export const LeadsPage: React.FC = () => {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [page, setPage] = useState(1);
  const [jumpPage, setJumpPage] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeadRecord | null>(null);
  const [noteModalLead, setNoteModalLead] = useState<LeadRecord | null>(null);
  const [noteText, setNoteText] = useState('');
  const [waLead, setWaLead] = useState<LeadRecord | null>(null);
  const [waForm, setWaForm] = useState({
    mode: 'template' as 'template' | 'text',
    templateName: 'hillsbuzz_pharmacy_update_en_',
    languageCode: 'en',
    bodyParam1: '',
    bodyParam2: 'your store online listing',
    textBody: '',
  });
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [parsingFile, setParsingFile] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [parsedLeads, setParsedLeads] = useState<
    Array<{
      personName: string;
      companyName?: string;
      email?: string;
      phone: string;
      requiredService: string;
      estimatedBudget: number;
      source: string;
      priority: 'Low' | 'Medium' | 'High' | 'Urgent';
      whatsapp?: string;
  country: string;
      city?: string;
      notes?: string;
      isDuplicate?: boolean;
      duplicateReason?: string;
    }>
  >([]);

  const [form, setForm] = useState({
    personName: '',
    companyName: '',
    email: '',
    phone: '',
    country: 'India',
    city: '',
    requiredService: SERVICES[0],
    estimatedBudget: 0,
    source: 'Website',
    priority: 'Medium',
    status: 'New',
    assignedTo: '',
    nextFollowUpDate: '',
  });

  const isDeletedTab = statusFilter === '__DELETED__';

  const { data: leadsResp, isLoading } = useQuery({
    queryKey: ['leads', page, view, search, statusFilter, sourceFilter, priorityFilter, cityFilter],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (search) p.set('search', search);
      if (statusFilter && !isDeletedTab) p.set('status', statusFilter);
      if (sourceFilter) p.set('source', sourceFilter);
      if (priorityFilter) p.set('priority', priorityFilter);
      if (cityFilter) p.set('city', cityFilter);
      p.set('page', view === 'kanban' ? '1' : String(page));
      p.set('limit', view === 'kanban' ? '100' : '20');
      const endpoint = isDeletedTab ? '/leads/trash' : '/leads';
      return (await api.get(`${endpoint}?${p.toString()}`)).data;
    },
  });

  const { data: leadAnalytics } = useQuery({
    queryKey: ['leads-analytics'],
    queryFn: async () => (await api.get('/leads/analytics')).data.data as {
      byStatus: Array<{ _id: string; count: number }>;
      deletedCount?: number;
    },
  });

  const statusCountMap = new Map<string, number>();
  let totalAllLeads = 0;
  for (const item of leadAnalytics?.byStatus || []) {
    statusCountMap.set(item._id, item.count);
    totalAllLeads += item.count;
  }

  const { data: employees } = useQuery({
    queryKey: ['employees-mini'],
    queryFn: async () => (await api.get('/hr/employees?limit=100')).data.data,
  });

  const { data: waStatus } = useQuery({
    queryKey: ['whatsapp-status'],
    queryFn: async () => (await api.get('/leads/whatsapp-status')).data.data as { configured: boolean },
  });

  const { data: waMessages } = useQuery({
    queryKey: ['lead-wa-messages', waLead?._id],
    queryFn: async () =>
      (await api.get(`/leads/${waLead?._id}/whatsapp-messages`)).data.data as Array<{
        _id: string;
        direction: 'inbound' | 'outbound';
        body: string;
        status: string;
        errorMessage?: string;
        createdAt: string;
      }>,
    enabled: Boolean(waLead?._id),
    refetchInterval: waLead ? 5000 : false,
  });

  const sendWhatsAppMutation = useMutation({
    mutationFn: () =>
      api.post(`/leads/${waLead?._id}/send-whatsapp`, {
        mode: waForm.mode,
        templateName: waForm.templateName,
        languageCode: waForm.languageCode,
        bodyParams: [waForm.bodyParam1.trim(), waForm.bodyParam2.trim()].filter(Boolean),
        textBody: waForm.textBody,
      }),
    onSuccess: (res) => {
      const payload = res.data.data;
      qc.invalidateQueries({ queryKey: ['lead-wa-messages', waLead?._id] });
      if (payload.sent) {
        toast.success(res.data.message);
        qc.invalidateQueries({ queryKey: ['leads'] });
      } else {
        toast.warning(res.data.message);
      }
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to send WhatsApp message';
      toast.error(msg);
    },
  });

  const openWhatsAppModal = (lead: LeadRecord) => {
    setWaLead(lead);
    setWaForm({
      mode: 'template',
      templateName: 'hillsbuzz_pharmacy_update_en_',
      languageCode: 'en',
      bodyParam1: lead.companyName || lead.personName || '',
      bodyParam2:
        lead.requiredService && lead.requiredService !== 'Website Development'
          ? lead.requiredService
          : 'your store online listing',
      textBody: `Hello Sir/Ma'am,\n\nमैं Amit, HillsBuzz Technologies Pvt. Ltd. से हूँ।\n\nUP FSDA के नए दिशा-निर्देशों को ध्यान में रखते हुए, हमने मेडिकल स्टोर एवं फार्मेसी संचालकों के लिए एक विशेष ऑनलाइन प्लेटफॉर्म तैयार किया है, जहाँ आप आसानी से और किफायती कीमत पर अपने मेडिकल स्टोर की वेबसाइट बनवा सकते हैं।\n\nइसके माध्यम से आपके मेडिकल स्टोर की जानकारी, संपर्क नंबर, पता और अन्य आवश्यक विवरण ऑनलाइन उपलब्ध हो सकेंगे।\n\n🌐 अधिक जानकारी एवं वेबसाइट बनवाने के लिए:\nhttps://www.hillsbuzz.com/pharmacy\n\nयदि आपके मेडिकल स्टोर की अभी तक वेबसाइट नहीं है, तो हम इसमें आपकी पूरी सहायता कर सकते हैं।\n\nधन्यवाद!\nTeam HillsBuzz`,
    });
  };

  useEffect(() => {
    const targetLeadId = searchParams.get('leadId');
    const openMode = searchParams.get('open');
    if (!targetLeadId) return;

    let cancelled = false;
    const openTargetLead = async () => {
      try {
        const res = await api.get(`/leads/${targetLeadId}`);
        const leadData = (res.data.data?.lead || res.data.data) as LeadRecord | undefined;
        if (!cancelled && leadData?._id) {
          if (openMode === 'whatsapp') {
            openWhatsAppModal(leadData);
          } else {
            handleOpenEdit(leadData);
          }
        }
      } catch {
        // Ignore if lead no longer exists
      } finally {
        if (!cancelled) {
          setSearchParams({}, { replace: true });
        }
      }
    };
    void openTargetLead();
    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams]);

  const saveMutation = useMutation({
    mutationFn: async (payload: typeof form) => {
      if (editingLead) {
        return api.put(`/leads/${editingLead._id}`, payload);
      }
      return api.post('/leads', payload);
    },
    onSuccess: () => {
      toast.success(editingLead ? 'Lead updated' : 'Lead created');
      setModalOpen(false);
      setEditingLead(null);
      qc.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to save lead';
      toast.error(msg);
    },
  });

  const convertMutation = useMutation({
    mutationFn: (id: string) => api.post(`/leads/${id}/convert`, {}),
    onSuccess: () => {
      toast.success('Lead converted to Client and Deal!');
      for (const key of ['deals-forecast', 'dashboard', 'leads-analytics']) qc.invalidateQueries({ queryKey: [key] });
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['clients'] });
      qc.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Conversion failed';
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/leads/${id}`),
    onSuccess: () => {
      toast.success('Lead moved to Trash');
      qc.invalidateQueries({ queryKey: ['trash'] });
      qc.invalidateQueries({ queryKey: ['leads-analytics'] });
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to delete lead';
      toast.error(msg);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => api.post(`/leads/${id}/restore`, {}),
    onSuccess: () => {
      toast.success('Lead restored to active list');
      qc.invalidateQueries({ queryKey: ['leads'] });
      qc.invalidateQueries({ queryKey: ['leads-analytics'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to restore lead';
      toast.error(msg);
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) => api.post(`/leads/${id}/notes`, { content }),
    onSuccess: (res) => {
      toast.success('Note added');
      setNoteText('');
      const updatedNotes = res.data?.data;
      if (Array.isArray(updatedNotes)) {
        setNoteModalLead((prev) => (prev ? { ...prev, notes: updatedNotes } : prev));
      }
      qc.invalidateQueries({ queryKey: ['leads'] });
    },
  });

  const handleOpenCreate = () => {
    setEditingLead(null);
    setForm({
      personName: '',
      companyName: '',
      email: '',
      phone: '',
      country: 'India',
      city: '',
      requiredService: SERVICES[0],
      estimatedBudget: 0,
      source: 'Website',
      priority: 'Medium',
      status: 'New',
      assignedTo: '',
      nextFollowUpDate: '',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (lead: LeadRecord) => {
    setEditingLead(lead);
    setForm({
      personName: lead.personName,
      companyName: lead.companyName || '',
      email: lead.email || '',
      phone: lead.phone,
      country: lead.country || 'India',
      city: lead.city || '',
      requiredService: lead.requiredService,
      estimatedBudget: lead.estimatedBudget || 0,
      source: lead.source,
      priority: lead.priority,
      status: lead.status,
      assignedTo: lead.assignedTo?._id || '',
      nextFollowUpDate: lead.nextFollowUpDate ? lead.nextFollowUpDate.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const handleExport = async () => {
    const res = await api.get('/leads/export', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hillsbuzz-leads.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingFile(true);
    setImportFileName(file.name);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/leads/parse-import', fd);
      setParsedLeads(res.data.data.rows || []);
      toast.success(res.data.message);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not read file';
      toast.error(msg);
      setParsedLeads([]);
    } finally {
      setParsingFile(false);
      e.target.value = '';
    }
  };

  const confirmImportMutation = useMutation({
    mutationFn: () => api.post('/leads/import', { leads: parsedLeads, skipDuplicates }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      setImportOpen(false);
      setParsedLeads([]);
      setImportFileName('');
      qc.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Import failed';
      toast.error(msg);
    },
  });

  const leads: LeadRecord[] = leadsResp?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Lead Management</h1>
          <p className="text-sm text-muted-foreground">Capture, qualify, and convert prospects into clients</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Trash section="leads" />
          <div className="inline-flex rounded-lg border bg-card p-0.5">
            <button
              onClick={() => setView('table')}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${view === 'table' ? 'bg-primary text-primary-foreground' : ''}`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
            <button
              onClick={() => setView('kanban')}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 ${view === 'kanban' ? 'bg-primary text-primary-foreground' : ''}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Kanban
            </button>
          </div>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5 mr-1" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setParsedLeads([]); setImportFileName(''); setImportOpen(true); }}>
            <Upload className="h-3.5 w-3.5 mr-1" /> Import File
          </Button>
          <Button size="sm" onClick={handleOpenCreate}>
            <Plus className="h-4 w-4 mr-1" /> Add Lead
          </Button>
        </div>
      </div>

      {/* Quick Status Tabs (Organizes leads cleanly by stage) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => { setStatusFilter(''); setPage(1); }}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
            statusFilter === '' ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-card border hover:bg-accent'
          }`}
        >
          All ({totalAllLeads})
        </button>
        {LEAD_STATUSES.map((st) => {
          const cnt = statusCountMap.get(st) || 0;
          return (
            <button
              key={st}
              onClick={() => { setStatusFilter(st); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === st ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-card border hover:bg-accent'
              }`}
            >
              {st} {cnt > 0 ? `(${cnt})` : ''}
            </button>
          );
        })}
        {hasPermission('leads', 'delete') && (
          <button
            onClick={() => { setStatusFilter('__DELETED__'); setView('table'); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1 ${
              isDeletedTab
                ? 'bg-destructive text-destructive-foreground shadow-sm'
                : 'bg-card border text-destructive hover:bg-destructive/10'
            }`}
          >
            <Trash2 className="h-3 w-3" />
            Deleted {(leadAnalytics?.deletedCount || 0) > 0 ? `(${leadAnalytics?.deletedCount})` : ''}
          </button>
        )}
      </div>

      {isDeletedTab && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          Deleted leads stay here for <strong>7 days</strong> and are then permanently hard-deleted automatically. Click <strong>Restore</strong> to bring a lead back.
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by name, company, email, phone, or ID..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <Input
            className="w-full sm:w-40"
            placeholder="Filter by city..."
            value={cityFilter}
            onChange={(e) => { setCityFilter(e.target.value); setPage(1); }}
          />
          <Select className="w-full sm:w-36" value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}>
            <option value="">All Priorities</option>
            {['Low', 'Medium', 'High', 'Urgent'].map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </Select>
          <Select className="w-full sm:w-44" value={sourceFilter} onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}>
            <option value="">All Sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Content */}
      {isLoading ? (
        <div className="h-64 rounded-xl border bg-card animate-pulse" />
      ) : leads.length === 0 ? (
        <EmptyState
          title="No leads found"
          description="Create your first lead or adjust search filters."
          action={<Button onClick={handleOpenCreate}>Add Lead</Button>}
        />
      ) : view === 'table' ? (
        <>
          {/* Mobile Card List (No horizontal scroll needed on phones) */}
          <div className="space-y-3 md:hidden">
            {leads.map((l) => (
              <Card key={l._id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{l.personName}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {l.leadId} {l.companyName ? `• ${l.companyName}` : ''}
                    </p>
                  </div>
                  <Badge variant={statusVariant(l.status)}>{l.status}</Badge>
                </div>
                <div className="text-xs space-y-0.5 text-muted-foreground">
                  <p className="text-foreground font-medium">{l.phone}</p>
                  {l.email && <p className="truncate">{l.email}</p>}
                  <p>{l.requiredService} • {formatINR(l.estimatedBudget)}</p>
                  <p>Added: {formatDateIN(l.createdAt)}{l.nextFollowUpDate ? ` • Follow-up: ${formatDateIN(l.nextFollowUpDate)}` : ''}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t">
                  {isDeletedTab ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => restoreMutation.mutate(l._id)}
                      disabled={restoreMutation.isPending}
                      className="flex-1"
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1" /> Restore Lead
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openWhatsAppModal(l)}
                        className="text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10 flex-1"
                      >
                        <Send className="h-3.5 w-3.5 mr-1" /> WhatsApp
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setNoteModalLead(l)} title="View / Add notes">
                        <MessageSquare className="h-3.5 w-3.5" />
                        {(l.notes?.length || 0) > 0 && (
                          <span className="ml-1 text-[10px] font-semibold">{l.notes?.length}</span>
                        )}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleOpenEdit(l)}>
                        Edit
                      </Button>
                      <RevertLead lead={l} />
                      {!l.convertedClient && l.status !== 'Lost' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (window.confirm('Convert ' + l.personName + ' into a client and create a deal?')) convertMutation.mutate(l._id);
                          }}
                          disabled={convertMutation.isPending}
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {hasPermission('leads', 'delete') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleteTarget(l)}
                          className="text-destructive border-destructive/30 hover:bg-destructive/10"
                          title="Move lead to Trash"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop / Tablet Table */}
          <Card className="hidden md:block">
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Lead</th>
                  <th className="px-4 py-3 text-left">Contact</th>
                  <th className="px-4 py-3 text-left">Service & Budget</th>
                  <th className="px-4 py-3 text-left">Source</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Added</th>
                  <th className="px-4 py-3 text-left">Follow-up</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leads.map((l) => (
                  <tr key={l._id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <p className="font-medium">{l.personName}</p>
                      <p className="text-xs text-muted-foreground">
                        {l.leadId} {l.companyName ? `• ${l.companyName}` : ''}
                      </p>
                      {l.notes && l.notes.length > 0 && (
                        <p
                          className="text-[11px] text-muted-foreground/90 truncate max-w-[240px] mt-0.5 cursor-pointer hover:text-foreground"
                          onClick={() => setNoteModalLead(l)}
                          title={l.notes[l.notes.length - 1].content}
                        >
                          Note: {l.notes[l.notes.length - 1].content}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p>{l.phone}</p>
                      <p className="text-muted-foreground">{l.email || '-'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium">{l.requiredService}</p>
                      <p className="text-muted-foreground">{formatINR(l.estimatedBudget)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{l.source}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(l.status)}>{l.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{formatDateIN(l.createdAt)}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{formatDateIN(l.nextFollowUpDate)}</td>
                    <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                      {isDeletedTab ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => restoreMutation.mutate(l._id)}
                          disabled={restoreMutation.isPending}
                        >
                          <RotateCcw className="h-3.5 w-3.5 mr-1" /> Restore
                        </Button>
                      ) : (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openWhatsAppModal(l)}
                            title="Send WhatsApp Message"
                            className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setNoteModalLead(l)} title="View / Add notes">
                            <MessageSquare className="h-3.5 w-3.5" />
                            {(l.notes?.length || 0) > 0 && (
                              <span className="ml-1 text-[10px] font-semibold text-primary">{l.notes?.length}</span>
                            )}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(l)}>
                            Edit
                          </Button>
                          <RevertLead lead={l} />
                          {!l.convertedClient && l.status !== 'Lost' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                if (window.confirm('Convert ' + l.personName + ' into a client and create a deal?')) convertMutation.mutate(l._id);
                              }}
                              disabled={convertMutation.isPending}
                            >
                              <ArrowRightCircle className="h-3.5 w-3.5 mr-1" /> Convert
                            </Button>
                          )}
                          {hasPermission('leads', 'delete') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteTarget(l)}
                              title="Move lead to Trash"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Pagination Bar */}
        {leadsResp?.meta && leadsResp.meta.totalPages > 1 && (() => {
          const totalPages = leadsResp.meta.totalPages;
          const pageNumbers: Array<number | '...'> = [];
          for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) {
              pageNumbers.push(i);
            } else if (pageNumbers[pageNumbers.length - 1] !== '...') {
              pageNumbers.push('...');
            }
          }
          return (
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
              <span>
                Page <strong className="text-foreground">{leadsResp.meta.page}</strong> of{' '}
                <strong className="text-foreground">{totalPages}</strong> ({leadsResp.meta.total} total leads)
              </span>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                {pageNumbers.map((num, idx) =>
                  num === '...' ? (
                    <span key={`ellipsis-${idx}`} className="px-1.5">…</span>
                  ) : (
                    <Button
                      key={num}
                      variant={num === page ? 'default' : 'outline'}
                      size="sm"
                      className="min-w-[2rem] px-2"
                      onClick={() => setPage(num)}
                    >
                      {num}
                    </Button>
                  )
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = Number(jumpPage);
                    if (parsed >= 1 && parsed <= totalPages) {
                      setPage(parsed);
                      setJumpPage('');
                    }
                  }}
                  className="flex items-center gap-1 ml-1"
                >
                  <Input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={jumpPage}
                    onChange={(e) => setJumpPage(e.target.value)}
                    placeholder="Page #"
                    className="h-8 w-16 text-xs px-2"
                  />
                  <Button type="submit" variant="outline" size="sm">
                    Go
                  </Button>
                </form>
              </div>
            </div>
          );
        })()}
        </>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {LEAD_STATUSES.slice(0, 6).map((st) => {
            const colLeads = leads.filter((l) => l.status === st);
            return (
              <div key={st} className="w-72 shrink-0 rounded-xl border bg-muted/30 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase">{st}</span>
                  <Badge variant="secondary">{colLeads.length}</Badge>
                </div>
                <div className="space-y-2">
                  {colLeads.map((l) => (
                    <Card key={l._id} className="p-3 cursor-pointer hover:border-primary" onClick={() => handleOpenEdit(l)}>
                      <p className="font-medium text-sm">{l.personName}</p>
                      <p className="text-xs text-muted-foreground">{l.companyName || l.phone}</p>
                      <div className="flex items-center justify-between mt-2 text-xs">
                        <span className="font-semibold text-primary">{formatINR(l.estimatedBudget)}</span>
                        <Badge variant={statusVariant(l.priority)}>{l.priority}</Badge>
                      </div>
                      {l.createdAt && (
                        <p className="text-[11px] text-muted-foreground mt-1.5">Added: {formatDateIN(l.createdAt)}</p>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Lead Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingLead ? `Edit Lead (${editingLead.leadId})` : 'Add New Lead'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate(form);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div className="space-y-1">
            <Label>Person Name *</Label>
            <Input required value={form.personName} onChange={(e) => setForm({ ...form, personName: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Company Name</Label>
            <Input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Phone *</Label>
            <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Email</Label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Required Service *</Label>
            <Select value={form.requiredService} onChange={(e) => setForm({ ...form, requiredService: e.target.value })}>
              {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Estimated Budget (INR)</Label>
            <Input type="number" min={0} value={form.estimatedBudget} onChange={(e) => setForm({ ...form, estimatedBudget: Number(e.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label>Source</Label>
            <Select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Status</Label>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Priority</Label>
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {['Low', 'Medium', 'High', 'Urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Assigned Sales Employee</Label>
            <Select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
              <option value="">Unassigned</option>
              {(employees || []).map((emp: { _id: string; fullName: string }) => (
                <option key={emp._id} value={emp._id}>{emp.fullName}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Country</Label>
            <Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Next Follow-up Date</Label>
            <Input type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Lead'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Notes History & Add Note Modal */}
      <Modal
        open={Boolean(noteModalLead)}
        onClose={() => setNoteModalLead(null)}
        title={`Notes — ${noteModalLead?.personName}`}
      >
        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/20 p-3 max-h-60 overflow-y-auto space-y-2.5">
            {!noteModalLead?.notes || noteModalLead.notes.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-3">
                No notes yet for this lead.
              </p>
            ) : (
              [...noteModalLead.notes].reverse().map((note, idx) => {
                const author =
                  typeof note.createdBy === 'object' && note.createdBy?.name
                    ? note.createdBy.name
                    : 'Team Member';
                return (
                  <div key={note._id || idx} className="rounded-md border bg-card p-2.5 text-xs space-y-1">
                    <p className="text-foreground whitespace-pre-wrap">{note.content}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {author} {note.createdAt ? `• ${formatDateIN(note.createdAt)}` : ''}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (noteModalLead && noteText.trim()) {
                addNoteMutation.mutate({ id: noteModalLead._id, content: noteText });
              }
            }}
            className="space-y-3"
          >
            <Textarea
              required
              rows={3}
              placeholder="Enter call summary or follow-up note..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setNoteModalLead(null)}>Close</Button>
              <Button type="submit" disabled={addNoteMutation.isPending}>
                {addNoteMutation.isPending ? 'Saving...' : 'Add Note'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Smart Lead File Import & Converter Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import & Convert Lead File"
        description="Upload any CSV, Excel (.xlsx/.xls), TSV, JSON, or TXT file. We will read it and let you review before converting into CRM leads."
        maxWidth="max-w-5xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4 bg-muted/20">
            <div>
              <p className="text-sm font-medium">
                {importFileName ? `Loaded: ${importFileName}` : 'Choose a file to parse leads'}
              </p>
              <p className="text-xs text-muted-foreground">
                Supports .csv, .xlsx, .xls, .tsv, .json, and .txt (key-value or contact lines)
              </p>
            </div>
            <label className="cursor-pointer inline-flex items-center justify-center h-9 rounded-md px-4 text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90">
              <Upload className="h-3.5 w-3.5 mr-1.5" />
              {parsingFile ? 'Reading File...' : 'Choose File'}
              <input
                type="file"
                accept=".csv,.xlsx,.xls,.tsv,.json,.txt"
                className="hidden"
                onChange={handleImportFileSelect}
                disabled={parsingFile}
              />
            </label>
          </div>

          {parsedLeads.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium">
                  Parsed {parsedLeads.length} lead(s) — edit any field below before importing:
                </span>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  <span>Skip existing duplicates</span>
                </label>
              </div>

              <div className="max-h-80 overflow-auto border rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b sticky top-0">
                    <tr>
                      <th className="px-2 py-2 text-left">Name</th>
                      <th className="px-2 py-2 text-left">Company</th>
                      <th className="px-2 py-2 text-left">Phone</th>
                      <th className="px-2 py-2 text-left">Email</th>
                      <th className="px-2 py-2 text-left">Service</th>
                      <th className="px-2 py-2 text-left">Budget</th>
                      <th className="px-2 py-2 text-left">Status</th>
                      <th className="px-2 py-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {parsedLeads.map((row, idx) => (
                      <tr key={idx} className={row.isDuplicate ? 'bg-amber-500/10' : ''}>
                        <td className="p-1.5">
                          <Input
                            className="h-7 text-xs"
                            value={row.personName}
                            onChange={(e) => {
                              const next = [...parsedLeads];
                              next[idx].personName = e.target.value;
                              setParsedLeads(next);
                            }}
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            className="h-7 text-xs"
                            value={row.companyName || ''}
                            onChange={(e) => {
                              const next = [...parsedLeads];
                              next[idx].companyName = e.target.value;
                              setParsedLeads(next);
                            }}
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            className="h-7 text-xs"
                            value={row.phone}
                            onChange={(e) => {
                              const next = [...parsedLeads];
                              next[idx].phone = e.target.value;
                              setParsedLeads(next);
                            }}
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            className="h-7 text-xs"
                            value={row.email || ''}
                            onChange={(e) => {
                              const next = [...parsedLeads];
                              next[idx].email = e.target.value;
                              setParsedLeads(next);
                            }}
                          />
                        </td>
                        <td className="p-1.5">
                          <Select
                            className="h-7 text-xs"
                            value={row.requiredService}
                            onChange={(e) => {
                              const next = [...parsedLeads];
                              next[idx].requiredService = e.target.value;
                              setParsedLeads(next);
                            }}
                          >
                            {SERVICES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </Select>
                        </td>
                        <td className="p-1.5">
                          <Input
                            type="number"
                            className="h-7 text-xs w-24"
                            value={row.estimatedBudget}
                            onChange={(e) => {
                              const next = [...parsedLeads];
                              next[idx].estimatedBudget = Number(e.target.value);
                              setParsedLeads(next);
                            }}
                          />
                        </td>
                        <td className="p-1.5">
                          {row.isDuplicate ? (
                            <Badge variant="warning" title={row.duplicateReason}>Duplicate</Badge>
                          ) : (
                            <Badge variant="success">Ready</Badge>
                          )}
                        </td>
                        <td className="p-1.5 text-right">
                          <button
                            type="button"
                            className="text-destructive p-1 hover:bg-destructive/10 rounded"
                            onClick={() => setParsedLeads(parsedLeads.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
                <Button
                  type="button"
                  disabled={confirmImportMutation.isPending}
                  onClick={() => confirmImportMutation.mutate()}
                >
                  {confirmImportMutation.isPending
                    ? 'Importing...'
                    : `Convert & Import ${parsedLeads.length} Lead(s)`}
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* WhatsApp Outreach Modal */}
      <Modal
        open={Boolean(waLead)}
        onClose={() => setWaLead(null)}
        title={`WhatsApp — ${waLead?.personName}`}
        description="Send a WhatsApp message directly to this lead."
      >
        {waLead && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendWhatsAppMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30 text-xs">
              <div>
                <p className="text-muted-foreground">Recipient Number</p>
                <p className="font-semibold text-sm">{waLead.whatsapp || waLead.phone || 'No number'}</p>
              </div>
              <Badge variant={waStatus?.configured ? 'success' : 'warning'}>
                {waStatus?.configured ? 'Connected' : 'Not Configured'}
              </Badge>
            </div>

            {!waStatus?.configured && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                WhatsApp messaging is not configured yet. Please contact your administrator to enable it.
              </div>
            )}

            {/* 2-Way Conversation Thread */}
            <div className="rounded-lg border bg-background p-3 max-h-48 overflow-y-auto space-y-2">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                Conversation History
              </p>
              {!waMessages || waMessages.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3 text-center">
                  No WhatsApp messages yet with this lead.
                </p>
              ) : (
                waMessages.map((m) => (
                  <div
                    key={m._id}
                    className={`flex flex-col max-w-[85%] rounded-lg px-3 py-2 text-xs ${
                      m.direction === 'outbound'
                        ? 'ml-auto bg-primary/10 text-foreground'
                        : 'mr-auto bg-muted text-foreground'
                    }`}
                  >
                    <p>{m.body}</p>
                    <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-muted-foreground">
                      <span>{m.direction === 'outbound' ? 'You' : waLead.personName}</span>
                      <span>
                        {formatDateIN(m.createdAt)} • {m.status}
                      </span>
                    </div>
                    {m.errorMessage && (
                      <p className="mt-1 text-[10px] text-destructive">{m.errorMessage}</p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-1">
              <Label>Message Type</Label>
              <Select
                value={waForm.mode}
                onChange={(e) => setWaForm({ ...waForm, mode: e.target.value as 'template' | 'text' })}
              >
                <option value="template">Message Template (Recommended for 1st Outreach)</option>
                <option value="text">Direct Message (For active replies)</option>
              </Select>
            </div>

            {waForm.mode === 'template' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Template Name *</Label>
                  <Input
                    required
                    value={waForm.templateName}
                    onChange={(e) => setWaForm({ ...waForm, templateName: e.target.value })}
                    placeholder="e.g. hillsbuzz_lead_outreach or hello_world"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Language Code</Label>
                  <Input
                    value={waForm.languageCode}
                    onChange={(e) => setWaForm({ ...waForm, languageCode: e.target.value })}
                    placeholder="en or en_US"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Param {'{{1}}'} (Lead / Business Name)</Label>
                  <Select
                    value={
                      waForm.bodyParam1 === (waLead.companyName || waLead.personName)
                        ? 'company'
                        : waForm.bodyParam1 === waLead.personName
                        ? 'person'
                        : 'custom'
                    }
                    onChange={(e) => {
                      if (e.target.value === 'company') {
                        setWaForm({ ...waForm, bodyParam1: waLead.companyName || waLead.personName || '' });
                      } else if (e.target.value === 'person') {
                        setWaForm({ ...waForm, bodyParam1: waLead.personName || '' });
                      }
                    }}
                  >
                    <option value="company">Store / Company: {waLead.companyName || waLead.personName}</option>
                    {waLead.companyName && waLead.companyName !== waLead.personName && (
                      <option value="person">Person Name: {waLead.personName}</option>
                    )}
                    <option value="custom">Custom Value</option>
                  </Select>
                  <Input
                    value={waForm.bodyParam1}
                    onChange={(e) => setWaForm({ ...waForm, bodyParam1: e.target.value })}
                    placeholder="Lead / Business Name"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Param {'{{2}}'} (Topic / Service)</Label>
                  <Select
                    value={
                      [
                        'your store online listing',
                        'setting up your store website',
                        waLead.requiredService,
                        'Website Development',
                      ].includes(waForm.bodyParam2)
                        ? waForm.bodyParam2
                        : 'custom'
                    }
                    onChange={(e) => {
                      if (e.target.value !== 'custom') {
                        setWaForm({ ...waForm, bodyParam2: e.target.value });
                      }
                    }}
                  >
                    <option value="your store online listing">your store online listing</option>
                    <option value="setting up your store website">setting up your store website</option>
                    {waLead.requiredService && (
                      <option value={waLead.requiredService}>Lead Service: {waLead.requiredService}</option>
                    )}
                    <option value="custom">Custom Value</option>
                  </Select>
                  <Input
                    value={waForm.bodyParam2}
                    onChange={(e) => setWaForm({ ...waForm, bodyParam2: e.target.value })}
                    placeholder="your store online listing"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <Label>Message Text *</Label>
                <Textarea
                  required
                  rows={4}
                  value={waForm.textBody}
                  onChange={(e) => setWaForm({ ...waForm, textBody: e.target.value })}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setWaLead(null)}>Cancel</Button>
              <Button type="submit" disabled={sendWhatsAppMutation.isPending}>
                <Send className="h-3.5 w-3.5 mr-1.5" />
                {sendWhatsAppMutation.isPending ? 'Sending...' : 'Send Message'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Move lead to Trash Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Move lead to Trash"
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              Are you sure you want to delete{' '}
              <strong className="text-foreground">
                {deleteTarget.personName} ({deleteTarget.leadId})
              </strong>
              ? You can restore it from Trash. Linked clients and deals will stay unchanged.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget._id)}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Move lead to Trash'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
