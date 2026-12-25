import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ITicketComment {
  author: Types.ObjectId;
  message: string;
  isInternal: boolean;
  createdAt: Date;
}

export interface ISupportTicket extends Document {
  ticketId: string;
  subject: string;
  description: string;
  category: 'Bug' | 'Feature Request' | 'Support' | 'Billing' | 'Server/Hosting' | 'General';
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Open' | 'In Progress' | 'Waiting for Client' | 'Resolved' | 'Closed';
  client: Types.ObjectId;
  project?: Types.ObjectId;
  assignedTo?: Types.ObjectId;
  comments: ITicketComment[];
  resolutionNotes?: string;
  firstResponseAt?: Date;
  resolvedAt?: Date;
  isDemo?: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ticketCommentSchema = new Schema<ITicketComment>(
  {
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true },
    isInternal: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketId: { type: String, required: true, unique: true, trim: true },
    subject: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ['Bug', 'Feature Request', 'Support', 'Billing', 'Server/Hosting', 'General'],
      default: 'Support',
    },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Waiting for Client', 'Resolved', 'Closed'],
      default: 'Open',
    },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'Employee', index: true },
    comments: { type: [ticketCommentSchema], default: [] },
    resolutionNotes: String,
    firstResponseAt: Date,
    resolvedAt: Date,
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

supportTicketSchema.index({ status: 1, priority: 1 });
supportTicketSchema.index({ subject: 'text', ticketId: 'text' });

export const SupportTicket =
  mongoose.models.SupportTicket || mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
