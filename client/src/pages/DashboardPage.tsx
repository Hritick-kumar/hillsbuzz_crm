import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  IndianRupee,
  TrendingUp,
  Users,
  Briefcase,
  FolderKanban,
  UserCheck,
  CheckSquare,
  AlertCircle,
} from 'lucide-react';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { formatINR, formatDateIN } from '@/lib/utils';

const COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export const DashboardPage: React.FC = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [department, setDepartment] = useState('');

  const { data: deptData } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => (await api.get('/hr/departments')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', startDate, endDate, department],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (department) params.set('department', department);
      const res = await api.get(`/dashboard?${params.toString()}`);
      return res.data.data;
    },
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 rounded-xl border bg-card animate-pulse" />
        ))}
      </div>
    );
  }

  const ov = data?.businessOverview || {};
  const sales = data?.sales || {};
  const proj = data?.projects || {};
  const emp = data?.employees || {};
  const tasks = data?.tasks || {};

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Executive Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Real-time business overview for HillsBuzz Private Limited
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            className="w-36"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
          />
          <Input
            type="date"
            className="w-36"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
          />
          <Select
            className="w-44"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            aria-label="Department filter"
          >
            <option value="">All Departments</option>
            {(deptData || []).map((d: { _id: string; name: string }) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Business Overview KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Revenue</p>
              <p className="text-2xl font-bold mt-1">{formatINR(ov.totalRevenue)}</p>
              <p className="text-xs text-muted-foreground mt-1">
                This month: {formatINR(ov.monthlyRevenue)}
              </p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Outstanding Payments</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">{formatINR(ov.outstandingPayments)}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Expenses: {formatINR(ov.totalExpenses)}
              </p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <AlertCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Net Operating Result</p>
              <p
                className={`text-2xl font-bold mt-1 ${
                  (ov.netOperatingResult || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {formatINR(ov.netOperatingResult)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Clients: {ov.activeClients || 0} active / {ov.totalClients || 0} total
              </p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Lead Conversion</p>
              <p className="text-2xl font-bold mt-1">{ov.conversionPercentage || 0}%</p>
              <p className="text-xs text-muted-foreground mt-1">
                {ov.convertedLeads || 0} won of {ov.totalLeads || 0} leads
              </p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Module Summary Row: Sales, Projects, HR, Tasks */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Sales Pipeline</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pipeline Value</span>
              <span className="font-semibold">{formatINR(sales.pipelineValue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Active / Won / Lost</span>
              <span>
                {sales.activeDeals || 0} / {sales.wonDeals || 0} / {sales.lostDeals || 0}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">New / Qualified Leads</span>
              <span>
                {sales.newLeads || 0} / {sales.qualifiedLeads || 0}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Projects</span>
              <span className="font-semibold">{proj.totalProjects || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Active / Completed</span>
              <span>
                {proj.activeProjects || 0} / {proj.completedProjects || 0}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delayed</span>
              <Badge variant={proj.delayedProjects > 0 ? 'destructive' : 'success'}>
                {proj.delayedProjects || 0}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Employees & HR</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Employees</span>
              <span className="font-semibold">{emp.totalEmployees || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Present Today</span>
              <span className="text-emerald-600 font-medium">{emp.presentToday || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">On Leave / Pending</span>
              <span>
                {emp.employeesOnLeave || 0} / {emp.pendingLeaveRequests || 0}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Tasks Overview</CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">My Open Tasks</span>
              <span className="font-semibold">{tasks.myTasks || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Upcoming / Completed</span>
              <span>
                {tasks.upcomingTasks || 0} / {tasks.completedTasks || 0}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Overdue Tasks</span>
              <Badge variant={tasks.overdueTasks > 0 ? 'destructive' : 'success'}>
                {tasks.overdueTasks || 0}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Revenue vs Expenses (INR)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.charts?.monthlyFinancials || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Lead Conversion Funnel</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.charts?.leadFunnel || []}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {(data?.charts?.leadFunnel || []).map((_: unknown, index: number) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Lists: Upcoming Deadlines, Pending Follow-ups, Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Project Deadlines</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {(proj.upcomingDeadlines || []).length === 0 ? (
              <p className="text-muted-foreground text-xs">No upcoming project deadlines.</p>
            ) : (
              proj.upcomingDeadlines.map((p: { _id: string; projectId: string; name: string; deadline: string; status: string }) => (
                <div key={p._id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">Due: {formatDateIN(p.deadline)}</p>
                  </div>
                  <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Lead Follow-ups</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {(data?.pendingFollowUps || []).length === 0 ? (
              <p className="text-muted-foreground text-xs">No pending follow-ups.</p>
            ) : (
              data.pendingFollowUps.map((l: { _id: string; personName: string; companyName?: string; nextFollowUpDate: string; status: string }) => (
                <div key={l._id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div>
                    <p className="font-medium">{l.personName}</p>
                    <p className="text-xs text-muted-foreground">
                      Follow-up: {formatDateIN(l.nextFollowUpDate)}
                    </p>
                  </div>
                  <Badge variant={statusVariant(l.status)}>{l.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activities</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {(data?.recentActivities || []).length === 0 ? (
              <p className="text-muted-foreground text-xs">No recent activity logged.</p>
            ) : (
              data.recentActivities.slice(0, 6).map((a: { _id: string; description: string; createdAt: string }) => (
                <div key={a._id} className="border-b pb-2 last:border-0">
                  <p className="text-xs font-medium">{a.description}</p>
                  <p className="text-[11px] text-muted-foreground">{formatDateIN(a.createdAt)}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
