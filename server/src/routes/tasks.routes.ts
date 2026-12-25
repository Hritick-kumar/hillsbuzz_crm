import { Router } from 'express';
import { z } from 'zod';
import { listTasks, createTask, updateTask, deleteTask } from '../controllers/tasks.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('tasks', 'view'), listTasks);
router.post(
  '/',
  requirePermission('tasks', 'create'),
  validate({
    body: z.object({
      title: z.string().min(2),
      project: z.string().min(1),
      description: z.string().optional(),
      assignedTo: z.string().optional(),
      milestone: z.string().optional(),
      status: z.string().optional(),
      priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
      dueDate: z.string().optional(),
      estimatedHours: z.coerce.number().min(0).optional(),
      subtasks: z.array(z.object({ title: z.string(), completed: z.boolean().optional() })).optional(),
    }),
  }),
  createTask
);
router.put('/:id', requirePermission('tasks', 'edit'), updateTask);
router.delete('/:id', requirePermission('tasks', 'delete'), deleteTask);

export default router;
