import mongoose, { Schema, Document, Types } from 'mongoose';

export const PROJECT_STATUSES = [
  'Planning',
  'Requirement Gathering',
  'In Progress',
  'On Hold',
  'Testing',
  'Client Review',
  'Completed',
  'Cancelled',
] as const;

export interface IProjectDiscussion {
  message: string;
  author: Types.ObjectId;
  isClientVisible: boolean;
  createdAt: Date;
}

export interface IProject extends Document {
  projectId: string;
  name: string;
  client: Types.ObjectId;
  deal?: Types.ObjectId;
  quotation?: Types.ObjectId;
  description?: string;
  serviceType: string;
  projectManager?: Types.ObjectId;
  assignedEmployees: Types.ObjectId[];
  startDate: Date;
  deadline?: Date;
  budget: number;
  projectValue: number;
  status: (typeof PROJECT_STATUSES)[number];
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  progress: number;
  discussions: IProjectDiscussion[];
  completedAt?: Date;
  isDemo?: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const discussionSchema = new Schema<IProjectDiscussion>(
  {
    message: { type: String, required: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isClientVisible: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const projectSchema = new Schema<IProject>(
  {
    projectId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    deal: { type: Schema.Types.ObjectId, ref: 'Deal' },
    quotation: { type: Schema.Types.ObjectId, ref: 'Quotation' },
    description: String,
    serviceType: { type: String, required: true, trim: true },
    projectManager: { type: Schema.Types.ObjectId, ref: 'Employee' },
    assignedEmployees: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],
    startDate: { type: Date, default: Date.now },
    deadline: Date,
    budget: { type: Number, default: 0, min: 0 },
    projectValue: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: PROJECT_STATUSES, default: 'Planning' },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    discussions: { type: [discussionSchema], default: [] },
    completedAt: Date,
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

projectSchema.index({ client: 1, status: 1 });
projectSchema.index({ projectManager: 1, status: 1 });
projectSchema.index({ name: 'text', projectId: 'text', serviceType: 'text' });

export const Project = mongoose.models.Project || mongoose.model<IProject>('Project', projectSchema);
