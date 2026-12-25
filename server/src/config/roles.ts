import { MODULES, ModuleName, PermissionAction, IModulePermission } from '../models/Role';

const ALL_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'export', 'approve'];
const CRUD_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete'];
const VIEW_CREATE_EDIT: PermissionAction[] = ['view', 'create', 'edit'];

const allModules = (actions: PermissionAction[]): IModulePermission[] =>
  MODULES.map((module) => ({ module, actions }));

const mapPermissions = (
  entries: Partial<Record<ModuleName, PermissionAction[]>>
): IModulePermission[] => {
  return Object.entries(entries).map(([module, actions]) => ({
    module: module as ModuleName,
    actions: actions || [],
  }));
};

export interface RoleSeedDefinition {
  name: string;
  slug: string;
  description: string;
  isSystem: boolean;
  permissions: IModulePermission[];
}

export const INITIAL_ROLES: RoleSeedDefinition[] = [
  {
    name: 'Super Admin',
    slug: 'super_admin',
    description: 'Full unrestricted system access including role and company configuration',
    isSystem: true,
    permissions: allModules(ALL_ACTIONS),
  },
  {
    name: 'Director',
    slug: 'director',
    description: 'Company director with full business visibility, approvals, and financial access',
    isSystem: true,
    permissions: allModules(ALL_ACTIONS),
  },
  {
    name: 'Admin',
    slug: 'admin',
    description: 'Administrative operations across CRM, projects, HR, and support',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view', 'export'],
      leads: ALL_ACTIONS,
      clients: ALL_ACTIONS,
      deals: ALL_ACTIONS,
      quotations: ALL_ACTIONS,
      projects: ALL_ACTIONS,
      tasks: ALL_ACTIONS,
      employees: ['view', 'create', 'edit', 'export'],
      attendance: ['view', 'create', 'edit', 'approve'],
      leaves: ['view', 'create', 'edit', 'approve'],
      finance: ['view', 'create', 'edit', 'export'],
      expenses: ['view', 'create', 'edit', 'approve'],
      invoices: ['view', 'create', 'edit', 'export'],
      tickets: ALL_ACTIONS,
      marketing: ALL_ACTIONS,
      documents: ALL_ACTIONS,
      reports: ['view', 'export'],
      notifications: ['view', 'create', 'edit', 'delete'],
      settings: ['view', 'edit'],
      users: ['view', 'create', 'edit'],
      audit_logs: ['view'],
    }),
  },
  {
    name: 'Sales Manager',
    slug: 'sales_manager',
    description: 'Manages sales pipeline, leads, clients, deals, quotations, and marketing',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view'],
      leads: ALL_ACTIONS,
      clients: ['view', 'create', 'edit', 'export'],
      deals: ALL_ACTIONS,
      quotations: ALL_ACTIONS,
      projects: ['view'],
      marketing: ALL_ACTIONS,
      documents: ['view', 'create', 'edit'],
      reports: ['view', 'export'],
      notifications: ['view', 'edit'],
      employees: ['view'],
    }),
  },
  {
    name: 'Sales Executive',
    slug: 'sales_executive',
    description: 'Handles assigned leads, client follow-ups, deals, and quotations',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view'],
      leads: ['view', 'create', 'edit', 'export'],
      clients: ['view', 'create', 'edit'],
      deals: ['view', 'create', 'edit'],
      quotations: ['view', 'create', 'edit'],
      marketing: ['view'],
      documents: ['view', 'create'],
      notifications: ['view', 'edit'],
      employees: ['view'],
    }),
  },
  {
    name: 'Project Manager',
    slug: 'project_manager',
    description: 'Manages software projects, milestones, tasks, time logs, and team delivery',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view'],
      clients: ['view'],
      projects: ALL_ACTIONS,
      tasks: ALL_ACTIONS,
      employees: ['view'],
      attendance: ['view', 'create'],
      leaves: ['view', 'create', 'approve'],
      tickets: ['view', 'create', 'edit'],
      documents: ['view', 'create', 'edit'],
      reports: ['view', 'export'],
      notifications: ['view', 'edit'],
    }),
  },
  {
    name: 'Developer',
    slug: 'developer',
    description: 'Software developer working on assigned projects, tasks, time logs, and tickets',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view'],
      projects: ['view'],
      tasks: ['view', 'create', 'edit'],
      attendance: ['view', 'create'],
      leaves: ['view', 'create'],
      tickets: ['view', 'edit'],
      documents: ['view', 'create'],
      notifications: ['view', 'edit'],
      expenses: ['view', 'create'],
    }),
  },
  {
    name: 'HR Manager',
    slug: 'hr_manager',
    description: 'Manages employees, attendance, leaves, payroll, and HR documents',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view'],
      employees: ALL_ACTIONS,
      attendance: ALL_ACTIONS,
      leaves: ALL_ACTIONS,
      payroll: ALL_ACTIONS,
      expenses: ['view', 'approve'],
      documents: ['view', 'create', 'edit', 'delete'],
      reports: ['view', 'export'],
      notifications: ['view', 'edit'],
    }),
  },
  {
    name: 'Accountant',
    slug: 'accountant',
    description: 'Manages invoices, GST, payments, expenses, reimbursements, and financial reports',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view', 'export'],
      clients: ['view'],
      quotations: ['view', 'export'],
      projects: ['view'],
      payroll: ['view', 'create', 'edit', 'export'],
      finance: ALL_ACTIONS,
      expenses: ALL_ACTIONS,
      invoices: ALL_ACTIONS,
      documents: ['view', 'create', 'edit', 'export'],
      reports: ['view', 'export'],
      notifications: ['view', 'edit'],
    }),
  },
  {
    name: 'Support Executive',
    slug: 'support_executive',
    description: 'Manages customer support tickets, client queries, and project issue resolution',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view'],
      clients: ['view'],
      projects: ['view'],
      tasks: ['view', 'create'],
      tickets: ALL_ACTIONS,
      attendance: ['view', 'create'],
      leaves: ['view', 'create'],
      documents: ['view', 'create'],
      notifications: ['view', 'edit'],
    }),
  },
  {
    name: 'Employee',
    slug: 'employee',
    description: 'Standard employee access for self-service attendance, leaves, tasks, and expenses',
    isSystem: true,
    permissions: mapPermissions({
      dashboard: ['view'],
      tasks: ['view', 'edit'],
      attendance: ['view', 'create'],
      leaves: ['view', 'create'],
      expenses: ['view', 'create'],
      documents: ['view'],
      notifications: ['view', 'edit'],
    }),
  },
];
