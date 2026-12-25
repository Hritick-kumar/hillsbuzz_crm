import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IEmailLog extends Document {
  to: string;
  subject: string;
  body: string;
  channel: 'smtp' | 'gmail' | 'whatsapp' | 'sms';
  status: 'Sent' | 'Failed' | 'Queued' | 'Skipped';
  errorMessage?: string;
  relatedEntityType?: string;
  relatedEntityId?: Types.ObjectId;
  sentBy?: Types.ObjectId;
  createdAt: Date;
}

const emailLogSchema = new Schema<IEmailLog>(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    channel: { type: String, enum: ['smtp', 'gmail', 'whatsapp', 'sms'], default: 'smtp' },
    status: { type: String, enum: ['Sent', 'Failed', 'Queued', 'Skipped'], default: 'Queued' },
    errorMessage: String,
    relatedEntityType: String,
    relatedEntityId: Schema.Types.ObjectId,
    sentBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const EmailLog =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>('EmailLog', emailLogSchema);
