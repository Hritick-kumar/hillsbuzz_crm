import { Request, Response } from 'express';
import { User } from '../models/User';
import { Role, MODULES } from '../models/Role';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { logAudit } from '../services/audit.service';

// --- USERS ---
export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = (req.query.search as string) || '';

  const filter: Record<string, unknown> = { isDeleted: false };
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('role', 'name slug')
      .populate('employee', 'employeeId fullName designation')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return sendSuccess(res, users, 'Users retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role, employee, phone, isActive } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase(), isDeleted: false });
  if (existing) throw ApiError.conflict('User with this email already exists');

  const roleDoc = await Role.findById(role);
  if (!roleDoc) throw ApiError.badRequest('Invalid role ID');

  const isActingSuperAdmin = (req.user as { role?: { slug?: string } })?.role?.slug === 'super_admin';
  if (roleDoc.slug === 'super_admin' && !isActingSuperAdmin) {
    throw ApiError.forbidden('Only a Super Admin can create a Super Admin account');
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role,
    employee: employee || undefined,
    phone,
    isActive: isActive ?? true,
  });

  const populated = await User.findById(user._id).populate('role', 'name slug');
  await logAudit({ req, action: 'CREATE_USER', module: 'users', targetId: String(user._id) });
  return sendSuccess(res, populated, 'User created successfully', 201);
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, role, employee, phone, isActive, password } = req.body;

  const user = await User.findOne({ _id: id, isDeleted: false }).populate('role', 'slug');
  if (!user) throw ApiError.notFound('User not found');

  const isActingSuperAdmin = (req.user as { role?: { slug?: string } })?.role?.slug === 'super_admin';
  const targetRoleSlug = (user.role as unknown as { slug?: string })?.slug;

  if (targetRoleSlug === 'super_admin' && !isActingSuperAdmin) {
    throw ApiError.forbidden('Only a Super Admin can modify a Super Admin account');
  }
  if (targetRoleSlug === 'super_admin' && isActive === false) {
    throw ApiError.forbidden('Super Admin accounts cannot be deactivated');
  }
  if (role !== undefined) {
    const newRoleDoc = await Role.findById(role);
    if (!newRoleDoc) throw ApiError.badRequest('Invalid role ID');
    if (newRoleDoc.slug === 'super_admin' && !isActingSuperAdmin) {
      throw ApiError.forbidden('Only a Super Admin can assign the Super Admin role');
    }
    if (targetRoleSlug === 'super_admin' && newRoleDoc.slug !== 'super_admin') {
      const superAdminCount = await User.countDocuments({ _id: { $ne: user._id }, role: user.role, isDeleted: false, isActive: true });
      if (superAdminCount === 0) {
        throw ApiError.badRequest('Cannot demote the only active Super Admin');
      }
    }
  }

  if (name !== undefined) user.name = name;
  if (role !== undefined) user.role = role;
  if (employee !== undefined) user.employee = employee || undefined;
  if (phone !== undefined) user.phone = phone;
  if (isActive !== undefined) user.isActive = isActive;
  if (password) {
    user.password = password;
    user.refreshTokens = [];
  }

  await user.save();
  const populated = await User.findById(user._id).populate('role', 'name slug');
  await logAudit({ req, action: 'UPDATE_USER', module: 'users', targetId: String(user._id) });
  return sendSuccess(res, populated, 'User updated successfully');
});

export const toggleUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const user = await User.findOne({ _id: id, isDeleted: false }).populate('role', 'slug');
  if (!user) throw ApiError.notFound('User not found');
  if (String(user._id) === req.user?._id) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }
  const targetRoleSlug = (user.role as unknown as { slug?: string })?.slug;
  if (targetRoleSlug === 'super_admin') {
    throw ApiError.forbidden('Super Admin accounts cannot be deactivated');
  }
  user.isActive = !user.isActive;
  if (!user.isActive) user.refreshTokens = [];
  await user.save();

  await logAudit({
    req,
    action: user.isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
    module: 'users',
    targetId: String(user._id),
  });
  return sendSuccess(res, { _id: user._id, isActive: user.isActive }, 'User status updated');
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (id === req.user?._id) throw ApiError.badRequest('Cannot delete your own account');
  const existingUser = await User.findOne({ _id: id, isDeleted: false }).populate('role', 'slug');
  if (!existingUser) throw ApiError.notFound('User not found');
  if ((existingUser.role as unknown as { slug?: string })?.slug === 'super_admin') {
    throw ApiError.forbidden('Super Admin accounts cannot be deleted');
  }
  const user = await User.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { isDeleted: true, isActive: false, refreshTokens: [] },
    { new: true }
  );
  if (!user) throw ApiError.notFound('User not found');
  await logAudit({ req, action: 'DELETE_USER', module: 'users', targetId: String(id) });
  return sendSuccess(res, null, 'User deleted');
});

// --- ROLES ---
export const listRoles = asyncHandler(async (_req: Request, res: Response) => {
  const roles = await Role.find().sort({ isSystem: -1, name: 1 });
  return sendSuccess(res, { roles, modules: MODULES }, 'Roles retrieved');
});

export const createRole = asyncHandler(async (req: Request, res: Response) => {
  const { name, description, permissions } = req.body;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const existing = await Role.findOne({ $or: [{ name }, { slug }] });
  if (existing) throw ApiError.conflict('Role with this name already exists');

  const role = await Role.create({ name, slug, description, isSystem: false, permissions });
  await logAudit({ req, action: 'CREATE_ROLE', module: 'roles', targetId: String(role._id) });
  return sendSuccess(res, role, 'Role created', 201);
});

export const updateRole = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, description, permissions } = req.body;
  const role = await Role.findById(id);
  if (!role) throw ApiError.notFound('Role not found');
  if (role.slug === 'super_admin') {
    throw ApiError.badRequest('Super Admin role permissions cannot be restricted');
  }

  if (name && !role.isSystem) role.name = name;
  if (description !== undefined) role.description = description;
  if (permissions) role.permissions = permissions;
  await role.save();

  await logAudit({ req, action: 'UPDATE_ROLE', module: 'roles', targetId: String(role._id) });
  return sendSuccess(res, role, 'Role updated');
});

export const deleteRole = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const role = await Role.findById(id);
  if (!role) throw ApiError.notFound('Role not found');
  if (role.isSystem) throw ApiError.badRequest('System roles cannot be deleted');

  const inUse = await User.countDocuments({ role: id, isDeleted: false });
  if (inUse > 0) throw ApiError.badRequest('Cannot delete role currently assigned to users');

  await Role.deleteOne({ _id: id });
  await logAudit({ req, action: 'DELETE_ROLE', module: 'roles', targetId: String(id) });
  return sendSuccess(res, null, 'Role deleted');
});
