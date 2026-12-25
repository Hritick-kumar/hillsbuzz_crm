import { Request, Response } from 'express';
import { Project } from '../models/Project';
import { Milestone } from '../models/Milestone';
import { Task } from '../models/Task';
import { TimeLog } from '../models/TimeLog';
import { DocumentModel } from '../models/Document';
import { Payment } from '../models/Payment';
import { ActivityLog } from '../models/ActivityLog';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { logActivity, logAudit } from '../services/audit.service';
import { createDefaultProjectTasks } from '../services/automation.service';
import { notifyRoleUsers } from '../services/notification.service';

export const recalcProjectProgress = async (projectId: string): Promise<number> => {
  const tasks = await Task.find({ project: projectId, isDeleted: false });
  if (!tasks.length) return 0;
  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const progress = Math.round((completed / tasks.length) * 100);
  await Project.findByIdAndUpdate(projectId, { progress });
  return progress;
};

export const listProjects = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  const status = req.query.status as string | undefined;
  const search = (req.query.search as string) || '';

  const filter: Record<string, unknown> = { isDeleted: false };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { projectId: { $regex: search, $options: 'i' } },
      { name: { $regex: search, $options: 'i' } },
      { serviceType: { $regex: search, $options: 'i' } },
    ];
  }

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .populate('client', 'clientId name')
      .populate('projectManager', 'employeeId fullName')
      .populate('assignedEmployees', 'employeeId fullName designation')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Project.countDocuments(filter),
  ]);

  return sendSuccess(res, projects, 'Projects retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const getProjectDetail = asyncHandler(async (req: Request, res: Response) => {
  const project = await Project.findOne({ _id: req.params.id, isDeleted: false })
    .populate('client', 'clientId name email phone')
    .populate('projectManager', 'employeeId fullName email designation')
    .populate('assignedEmployees', 'employeeId fullName email designation')
    .populate('discussions.author', 'name email');

  if (!project) throw ApiError.notFound('Project not found');

  const [tasks, milestones, timeLogs, files, payments, activities] = await Promise.all([
    Task.find({ project: project._id, isDeleted: false })
      .populate('assignedTo', 'employeeId fullName')
      .sort({ createdAt: -1 }),
    Milestone.find({ project: project._id, isDeleted: false }).sort({ dueDate: 1 }),
    TimeLog.find({ project: project._id })
      .populate('employee', 'employeeId fullName')
      .populate('task', 'taskId title')
      .sort({ date: -1 }),
    DocumentModel.find({ project: project._id, isDeleted: false }).sort({ createdAt: -1 }),
    Payment.find({ project: project._id, isDeleted: false }).sort({ paymentDate: -1 }),
    ActivityLog.find({ entityType: 'project', entityId: project._id })
      .populate('performedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(30),
  ]);

  return sendSuccess(
    res,
    { project, tasks, milestones, timeLogs, files, payments, activities },
    'Project detail retrieved'
  );
});

export const createProject = asyncHandler(async (req: Request, res: Response) => {
  const projectId = await getNextSequence('project', 'HB-PRJ-');
  const { createDefaultTasks = true, ...rest } = req.body;

  const project = await Project.create({
    ...rest,
    projectId,
    createdBy: req.user?._id,
  });

  if (createDefaultTasks) {
    await createDefaultProjectTasks(project._id as never, project.name, req.user?._id);
  }

  await logActivity({
    entityType: 'project',
    entityId: String(project._id),
    action: 'CREATED',
    description: `Project ${project.projectId} (${project.name}) created`,
    performedBy: req.user?._id,
  });

  const populated = await Project.findById(project._id)
    .populate('client', 'clientId name')
    .populate('projectManager', 'employeeId fullName');
  return sendSuccess(res, populated, 'Project created successfully', 201);
});

export const updateProject = asyncHandler(async (req: Request, res: Response) => {
  const project = await Project.findOne({ _id: req.params.id, isDeleted: false });
  if (!project) throw ApiError.notFound('Project not found');

  const prevStatus = project.status;
  Object.assign(project, req.body);

  if (project.status === 'Completed' && prevStatus !== 'Completed') {
    project.completedAt = new Date();
    project.progress = 100;
    await notifyRoleUsers(['super_admin', 'director', 'project_manager'], {
      title: 'Project Completed',
      message: `Project ${project.projectId} (${project.name}) has been marked Completed.`,
      type: 'success',
      category: 'project',
      link: `/projects/${project._id}`,
    });
  }

  await project.save();

  await logActivity({
    entityType: 'project',
    entityId: String(project._id),
    action: prevStatus !== project.status ? 'STATUS_CHANGED' : 'UPDATED',
    description:
      prevStatus !== project.status
        ? `Status changed from ${prevStatus} to ${project.status}`
        : `Project ${project.projectId} updated`,
    performedBy: req.user?._id,
  });

  const populated = await Project.findById(project._id)
    .populate('client', 'clientId name')
    .populate('projectManager', 'employeeId fullName');
  return sendSuccess(res, populated, 'Project updated');
});

export const deleteProject = asyncHandler(async (req: Request, res: Response) => {
  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!project) throw ApiError.notFound('Project not found');
  await logAudit({ req, action: 'DELETE_PROJECT', module: 'projects', targetId: String(req.params.id) });
  return sendSuccess(res, null, 'Project deleted');
});

// Milestones
export const createMilestone = asyncHandler(async (req: Request, res: Response) => {
  const milestone = await Milestone.create({
    ...req.body,
    project: req.params.id,
  });
  return sendSuccess(res, milestone, 'Milestone created', 201);
});

export const updateMilestone = asyncHandler(async (req: Request, res: Response) => {
  const update = { ...req.body };
  if (update.status === 'Completed') update.completedAt = new Date();
  const milestone = await Milestone.findOneAndUpdate(
    { _id: req.params.milestoneId, project: req.params.id, isDeleted: false },
    update,
    { new: true }
  );
  if (!milestone) throw ApiError.notFound('Milestone not found');
  return sendSuccess(res, milestone, 'Milestone updated');
});

// Discussions
export const addProjectDiscussion = asyncHandler(async (req: Request, res: Response) => {
  const project = await Project.findOne({ _id: req.params.id, isDeleted: false });
  if (!project) throw ApiError.notFound('Project not found');

  project.discussions.push({
    message: req.body.message,
    isClientVisible: Boolean(req.body.isClientVisible),
    author: req.user?._id as never,
    createdAt: new Date(),
  });
  await project.save();

  const populated = await Project.findById(project._id).populate('discussions.author', 'name email');
  return sendSuccess(res, populated?.discussions || [], 'Discussion posted', 201);
});

// Time Logs
export const addTimeLog = asyncHandler(async (req: Request, res: Response) => {
  const timeLog = await TimeLog.create({
    ...req.body,
    project: req.params.id,
    employee: req.body.employee || req.user?.employee,
  });
  const populated = await TimeLog.findById(timeLog._id)
    .populate('employee', 'employeeId fullName')
    .populate('task', 'taskId title');
  return sendSuccess(res, populated, 'Time log recorded', 201);
});
