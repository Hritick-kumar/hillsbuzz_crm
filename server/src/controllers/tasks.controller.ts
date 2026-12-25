import { Request, Response } from 'express';
import { Task } from '../models/Task';
import { Employee } from '../models/Employee';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { getNextSequence } from '../utils/sequence';
import { recalcProjectProgress } from './projects.controller';
import { createNotification } from '../services/notification.service';

export const listTasks = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const status = req.query.status as string | undefined;
  const project = req.query.project as string | undefined;
  const assignedTo = req.query.assignedTo as string | undefined;
  const search = (req.query.search as string) || '';

  const filter: Record<string, unknown> = { isDeleted: false };
  if (status) filter.status = status;
  if (project) filter.project = project;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (search) {
    filter.$or = [
      { taskId: { $regex: search, $options: 'i' } },
      { title: { $regex: search, $options: 'i' } },
    ];
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('project', 'projectId name')
      .populate('assignedTo', 'employeeId fullName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return sendSuccess(res, tasks, 'Tasks retrieved', 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const createTask = asyncHandler(async (req: Request, res: Response) => {
  const taskId = await getNextSequence('task', 'HB-TSK-');
  const task = await Task.create({
    ...req.body,
    taskId,
    createdBy: req.user?._id,
  });

  await recalcProjectProgress(String(task.project));

  if (task.assignedTo) {
    const emp = await Employee.findById(task.assignedTo).select('user');
    if (emp?.user) {
      await createNotification({
        recipient: emp.user,
        title: 'New Task Assigned',
        message: `Task ${task.taskId}: "${task.title}" has been assigned to you.`,
        type: 'info',
        category: 'task',
        link: '/tasks',
      });
    }
  }

  const populated = await Task.findById(task._id)
    .populate('project', 'projectId name')
    .populate('assignedTo', 'employeeId fullName');
  return sendSuccess(res, populated, 'Task created', 201);
});

export const updateTask = asyncHandler(async (req: Request, res: Response) => {
  const task = await Task.findOne({ _id: req.params.id, isDeleted: false });
  if (!task) throw ApiError.notFound('Task not found');

  const prevStatus = task.status;
  Object.assign(task, req.body);
  if (task.status === 'Completed' && prevStatus !== 'Completed') {
    task.completedAt = new Date();
  }
  await task.save();

  await recalcProjectProgress(String(task.project));

  const populated = await Task.findById(task._id)
    .populate('project', 'projectId name')
    .populate('assignedTo', 'employeeId fullName');
  return sendSuccess(res, populated, 'Task updated');
});

export const deleteTask = asyncHandler(async (req: Request, res: Response) => {
  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true },
    { new: true }
  );
  if (!task) throw ApiError.notFound('Task not found');
  await recalcProjectProgress(String(task.project));
  return sendSuccess(res, null, 'Task deleted');
});
