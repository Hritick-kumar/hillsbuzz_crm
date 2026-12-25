import { Router } from 'express';
import { z } from 'zod';
import {
  listProjects,
  getProjectDetail,
  createProject,
  updateProject,
  deleteProject,
  createMilestone,
  updateMilestone,
  addProjectDiscussion,
  addTimeLog,
} from '../controllers/projects.controller';
import { authenticate } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validate.middleware';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('projects', 'view'), listProjects);
router.get('/:id', requirePermission('projects', 'view'), getProjectDetail);
router.post(
  '/',
  requirePermission('projects', 'create'),
  validate({
    body: z.object({
      name: z.string().min(2),
      client: z.string().min(1),
      serviceType: z.string().min(2),
      description: z.string().optional(),
      projectManager: z.string().optional(),
      assignedEmployees: z.array(z.string()).optional(),
      startDate: z.string().optional(),
      deadline: z.string().optional(),
      budget: z.coerce.number().min(0).optional(),
      projectValue: z.coerce.number().min(0).optional(),
      status: z.string().optional(),
      priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
      createDefaultTasks: z.boolean().optional(),
    }),
  }),
  createProject
);
router.put('/:id', requirePermission('projects', 'edit'), updateProject);
router.delete('/:id', requirePermission('projects', 'delete'), deleteProject);

router.post('/:id/milestones', requirePermission('projects', 'edit'), createMilestone);
router.put('/:id/milestones/:milestoneId', requirePermission('projects', 'edit'), updateMilestone);
router.post(
  '/:id/discussions',
  requirePermission('projects', 'view'),
  validate({ body: z.object({ message: z.string().min(1), isClientVisible: z.boolean().optional() }) }),
  addProjectDiscussion
);
router.post(
  '/:id/timelogs',
  requirePermission('projects', 'view'),
  validate({
    body: z.object({
      hours: z.coerce.number().min(0.1).max(24),
      task: z.string().optional(),
      employee: z.string().optional(),
      date: z.string().optional(),
      billable: z.boolean().optional(),
      description: z.string().optional(),
    }),
  }),
  addTimeLog
);

export default router;
