import mongoose, { Schema, Document, Types } from 'mongoose';

export const DEAL_STAGES = [
  'New Opportunity',
  'Discovery',
  'Requirement Gathering',
  'Proposal',
  'Negotiation',
  'Won',
  'Lost',
] as const;

export interface IDeal extends Document {
  dealId: string;
  title: string;
  client?: Types.ObjectId;
  lead?: Types.ObjectId;
  value: number;
  expectedClosingDate?: Date;
  assignedTo?: Types.ObjectId;
  probability: number;
  stage: (typeof DEAL_STAGES)[number];
  serviceCategory: string;
  competitorInfo?: string;
  lostReason?: string;
  internalNotes?: string;
  wonAt?: Date;
  convertedProject?: Types.ObjectId;
  isDemo?: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const dealSchema = new Schema<IDeal>(
  {
    dealId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client' },
    lead: { type: Schema.Types.ObjectId, ref: 'Lead' },
    value: { type: Number, required: true, min: 0 },
    expectedClosingDate: Date,
    assignedTo: { type: Schema.Types.ObjectId, ref: 'Employee' },
    probability: { type: Number, min: 0, max: 100, default: 20 },
    stage: { type: String, enum: DEAL_STAGES, default: 'New Opportunity' },
    serviceCategory: { type: String, required: true, trim: true },
    competitorInfo: String,
    lostReason: String,
    internalNotes: String,
    wonAt: Date,
    convertedProject: { type: Schema.Types.ObjectId, ref: 'Project' },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

dealSchema.index({ stage: 1, assignedTo: 1 });
dealSchema.index({ title: 'text', dealId: 'text', serviceCategory: 'text' });

export const Deal = mongoose.models.Deal || mongoose.model<IDeal>('Deal', dealSchema);
