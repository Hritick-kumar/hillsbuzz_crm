import mongoose, { Schema, Document } from 'mongoose';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'approve';

export const MODULES = [
  'dashboard',
  'leads',
  'clients',
  'deals',
  'quotations',
  'projects',
  'tasks',
  'employees',
  'attendance',
  'leaves',
  'payroll',
  'finance',
  'expenses',
  'invoices',
  'tickets',
  'marketing',
  'documents',
  'reports',
  'notifications',
  'settings',
  'users',
  'roles',
  'audit_logs',
] as const;

export type ModuleName = (typeof MODULES)[number];

export interface IModulePermission {
  module: ModuleName;
  actions: PermissionAction[];
}

export interface IRole extends Document {
  name: string;
  slug: string;
  description?: string;
  isSystem: boolean;
  permissions: IModulePermission[];
  createdAt: Date;
  updatedAt: Date;
}

const modulePermissionSchema = new Schema<IModulePermission>(
  {
    module: { type: String, enum: MODULES, required: true },
    actions: [
      {
        type: String,
        enum: ['view', 'create', 'edit', 'delete', 'export', 'approve'],
      },
    ],
  },
  { _id: false }
);

const roleSchema = new Schema<IRole>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
    description: { type: String, trim: true },
    isSystem: { type: Boolean, default: false },
    permissions: [modulePermissionSchema],
  },
  { timestamps: true }
);

export const Role = mongoose.models.Role || mongoose.model<IRole>('Role', roleSchema);
