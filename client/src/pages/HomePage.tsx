import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  MessageSquare,
  FolderKanban,
  FileSpreadsheet,
  UserCheck,
  BarChart3,
  ShieldCheck,
  ArrowRight,
  LogIn,
  CheckCircle2,
  Globe,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const MODULES = [
  {
    icon: Users,
    title: 'Lead Management & Smart Import',
    desc: 'Capture leads manually or upload CSV, Excel, JSON, and TXT files with automatic header detection, duplicate checks, Kanban boards, and one-click conversion.',
  },
  {
    icon: MessageSquare,
    title: 'WhatsApp Business Cloud API',
    desc: 'Send approved Meta WhatsApp templates and 24-hour session replies directly from the CRM with live delivery tracking and two-way customer reply threads.',
  },
  {
    icon: FolderKanban,
    title: 'Software Project & Task Delivery',
    desc: 'Manage milestones, sprint tasks, developer assignments, time logs, client discussions, and automated project progress tracking.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Indian GST Invoicing & Finance',
    desc: 'Generate Intra-State (CGST+SGST), Inter-State (IGST), Zero-Rated, and Commercial invoices with PDF export, payment balance tracking, and expense approvals.',
  },
  {
    icon: UserCheck,
    title: 'Employee, Attendance & Payroll',
    desc: 'Track daily check-ins, leave approvals, employee records, and configurable Indian payroll (PF, ESI, Professional Tax, TDS) with salary slip PDFs.',
  },
  {
    icon: ShieldCheck,
    title: 'Enterprise RBAC & Audit Logs',
    desc: '11 built-in roles plus custom permissions across every module, JWT refresh-token rotation, rate limiting, and complete financial & security audit trails.',
  },
];

export const HomePage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Public Top Navbar */}
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="HillsBuzz CRM Logo" className="h-9 w-9 rounded-lg shadow-sm" />
            <div>
              <span className="font-bold text-base tracking-tight block leading-none">HillsBuzz CRM</span>
              <span className="text-[11px] text-muted-foreground">HillsBuzz Private Limited</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <a href="#modules" className="hover:text-foreground transition-colors">Modules</a>
            <a href="#security" className="hover:text-foreground transition-colors">Security</a>
            <a href="https://hillsbuzz.com" target="_blank" rel="noreferrer" className="hover:text-foreground transition-colors inline-flex items-center gap-1">
              hillsbuzz.com <Globe className="h-3.5 w-3.5" />
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button size="sm" className="gap-1.5">
                <LogIn className="h-4 w-4" /> CRM Login
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden py-16 sm:py-24 px-4 sm:px-6 bg-slate-950 text-white border-b border-slate-800">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.32),_transparent_60%)]" />
          <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
              <span>HillsBuzz Private Limited • Dehradun, India</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              Unified CRM & Business Management for Software Teams
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
              <strong className="text-white">HillsBuzz CRM</strong> brings together Lead Management, Official WhatsApp Business API Outreach,
              Client 360° Profiles, Software Project Delivery, HR & Payroll, and Indian GST Invoicing in one secure workspace.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link to="/login" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto gap-2 bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25">
                  Sign In to CRM <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#modules" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full sm:w-auto border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800 hover:text-white">
                  Explore Modules
                </Button>
              </a>
            </div>
          </div>
        </section>

        {/* Modules Grid */}
        <section id="modules" className="py-14 sm:py-16 px-4 sm:px-6 max-w-6xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold">Everything Needed to Operate HillsBuzz</h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              Built specifically for software development, web & mobile agencies, and IT service operations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {MODULES.map((m) => (
              <Card key={m.title} className="hover:border-primary/40 transition-colors">
                <CardContent className="p-6 space-y-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <m.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-base">{m.title}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{m.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Highlights / Security */}
        <section id="security" className="py-12 px-4 sm:px-6 bg-muted/30 border-t">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-4">
              <h2 className="text-2xl font-bold">Built for Security, Compliance & Scale</h2>
              <p className="text-sm text-muted-foreground">
                Every API endpoint enforces server-side role permissions, encrypted passwords, and audit logging.
              </p>
              <ul className="space-y-2 text-sm">
                {[
                  '11 predefined roles + custom role permission matrix',
                  'Real-time Socket.IO alerts & automated workflow reminders',
                  'Server-side GST calculation & instant PDF generation',
                  'Mobile, tablet, and desktop responsive workspace',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Card className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <BarChart3 className="h-8 w-8 text-primary" />
                <div>
                  <h3 className="font-semibold">Team Member Access</h3>
                  <p className="text-xs text-muted-foreground">Authorized HillsBuzz employees & directors</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Already have your HillsBuzz work credentials? Sign in to access your Dashboard, Leads, Projects, and Invoices.
              </p>
              <Link to="/login" className="block">
                <Button className="w-full gap-2">
                  <LogIn className="h-4 w-4" /> Go to Login Page
                </Button>
              </Link>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t py-6 px-4 sm:px-6 text-xs text-muted-foreground">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} HillsBuzz Private Limited. All rights reserved.</p>
          <p>Dehradun, Uttarakhand, India • info@hillsbuzz.com</p>
        </div>
      </footer>
    </div>
  );
};
