import { Router } from 'express';
import { z } from 'zod';
import {
  listUsers,
  createUser,
  updateUser,
  toggleUserStatus,
  deleteUser,
  listRoles,
  createRole,
  updateRole,
  deleteRole,
} from '../controllers/usersAndRoles.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

// Users
router.get('/users', requirePermission('users', 'view'), listUsers);
router.post(
  '/users',
  requirePermission('users', 'create'),
  validate({
    body: z.object({
      name: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(8),
      role: z.string().min(1),
      employee: z.string().optional(),
      phone: z.string().optional(),
      isActive: z.boolean().optional(),
    }),
  }),
  createUser
);
router.put('/users/:id', requirePermission('users', 'edit'), updateUser);
router.patch('/users/:id/toggle-status', requirePermission('users', 'edit'), toggleUserStatus);
router.delete('/users/:id', requirePermission('users', 'delete'), deleteUser);

// Roles
router.get('/roles', requirePermission('roles', 'view'), listRoles);
router.post(
  '/roles',
  requirePermission('roles', 'create'),
  validate({
    body: z.object({
      name: z.string().min(2),
      description: z.string().optional(),
      permissions: z.array(
        z.object({
          module: z.string(),
          actions: z.array(z.enum(['view', 'create', 'edit', 'delete', 'export', 'approve'])),
        })
      ),
    }),
  }),
  createRole
);
router.put('/roles/:id', requirePermission('roles', 'edit'), updateRole);
router.delete('/roles/:id', requirePermission('roles', 'delete'), deleteRole);

export default router;
