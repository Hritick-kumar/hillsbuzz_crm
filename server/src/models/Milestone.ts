import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IMilestone extends Document {
  project: Types.ObjectId;
  title: string;
  description?: string;
  dueDate?: Date;
  amount?: number;
  status: 'Pending' | 'In Progress' | 'Completed';
  completedAt?: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const milestoneSchema = new Schema<IMilestone>(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: String,
    dueDate: Date,
    amount: { type: Number, default: 0 },
    status: { type: String, enum: ['Pending', 'In Progress', 'Completed'], default: 'Pending' },
    completedAt: Date,
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Milestone =
  mongoose.models.Milestone || mongoose.model<IMilestone>('Milestone', milestoneSchema);
