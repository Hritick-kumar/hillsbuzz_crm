import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IActivityLog extends Document {
  entityType: 'lead' | 'client' | 'deal' | 'quotation' | 'project' | 'task' | 'invoice' | 'ticket' | 'employee';
  entityId: Types.ObjectId;
  action: string;
  description: string;
  performedBy?: Types.ObjectId;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    entityType: {
      type: String,
      enum: ['lead', 'client', 'deal', 'quotation', 'project', 'task', 'invoice', 'ticket', 'employee'],
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, required: true },
    description: { type: String, required: true },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

export const ActivityLog =
  mongoose.models.ActivityLog || mongoose.model<IActivityLog>('ActivityLog', activityLogSchema);
