import mongoose, { Schema, Document, Types } from 'mongoose';

export const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'In Review',
  'Testing',
  'Completed',
  'Blocked',
] as const;

export interface ISubtask {
  title: string;
  completed: boolean;
  assignedTo?: Types.ObjectId;
}

export interface ITask extends Document {
  taskId: string;
  title: string;
  description?: string;
  project: Types.ObjectId;
  milestone?: Types.ObjectId;
  assignedTo?: Types.ObjectId;
  status: (typeof TASK_STATUSES)[number];
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  dueDate?: Date;
  estimatedHours?: number;
  subtasks: ISubtask[];
  dependencies: Types.ObjectId[];
  overdueNotified?: boolean;
  completedAt?: Date;
  isDemo?: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const subtaskSchema = new Schema<ISubtask>(
  {
    title: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'Employee' },
  },
  { _id: true }
);

const taskSchema = new Schema<ITask>(
  {
    taskId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: String,
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    milestone: { type: Schema.Types.ObjectId, ref: 'Milestone' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'Employee', index: true },
    status: { type: String, enum: TASK_STATUSES, default: 'To Do' },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    dueDate: Date,
    estimatedHours: { type: Number, default: 0 },
    subtasks: { type: [subtaskSchema], default: [] },
    dependencies: [{ type: Schema.Types.ObjectId, ref: 'Task' }],
    overdueNotified: { type: Boolean, default: false },
    completedAt: Date,
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

taskSchema.index({ project: 1, status: 1 });
taskSchema.index({ title: 'text', taskId: 'text' });

export const Task = mongoose.models.Task || mongoose.model<ITask>('Task', taskSchema);
