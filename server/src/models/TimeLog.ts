import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ITimeLog extends Document {
  project: Types.ObjectId;
  task?: Types.ObjectId;
  employee: Types.ObjectId;
  date: Date;
  hours: number;
  billable: boolean;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const timeLogSchema = new Schema<ITimeLog>(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    task: { type: Schema.Types.ObjectId, ref: 'Task' },
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    hours: { type: Number, required: true, min: 0.1, max: 24 },
    billable: { type: Boolean, default: true },
    description: String,
  },
  { timestamps: true }
);

export const TimeLog = mongoose.models.TimeLog || mongoose.model<ITimeLog>('TimeLog', timeLogSchema);
