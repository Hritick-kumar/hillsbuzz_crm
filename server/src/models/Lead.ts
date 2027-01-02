import mongoose, { Schema, Document, Types } from 'mongoose';

export const LEAD_SOURCES = [
  'Website',
  'Google Business',
  'LinkedIn',
  'Facebook',
  'Instagram',
  'WhatsApp',
  'Cold Email',
  'Referral',
  'Freelancing Platforms',
  'Other',
] as const;

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Won',
  'Lost',
  'Not Interested',
  'Not on WhatsApp',
] as const;

export const SERVICES_LIST = [
  'Website Development',
  'Web Application Development',
  'Mobile Application Development',
  'Custom Software Development',
  'E-commerce Development',
  'UI/UX Design',
  'Backend and API Development',
  'AI and Automation Solutions',
  'IT Consulting',
  'Website Maintenance and Technical Support',
] as const;

export interface ILeadNote {
  content: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
}

export interface ILead extends Document {
  leadId: string;
  personName: string;
  companyName?: string;
  email?: string;
  phone: string;
  whatsapp?: string;
  country: string;
  city?: string;
  website?: string;
  industry?: string;
  requiredService: string;
  estimatedBudget: number;
  source: string;
  campaign?: Types.ObjectId;
  assignedTo?: Types.ObjectId;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: (typeof LEAD_STATUSES)[number];
  expectedClosingDate?: Date;
  notes: ILeadNote[];
  lastContactedDate?: Date;
  nextFollowUpDate?: Date;
  followUpReminderSent?: boolean;
  convertedClient?: Types.ObjectId;
  convertedDeal?: Types.ObjectId;
  convertedAt?: Date;
  previousStatus?: (typeof LEAD_STATUSES)[number];
  isDemo?: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const leadNoteSchema = new Schema<ILeadNote>(
  {
    content: { type: String, required: true, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const leadSchema = new Schema<ILead>(
  {
    leadId: { type: String, required: true, unique: true, trim: true },
    personName: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: { type: String, trim: true },
    country: { type: String, default: 'India', trim: true },
    city: { type: String, trim: true },
    website: { type: String, trim: true },
    industry: { type: String, trim: true },
    requiredService: { type: String, required: true, trim: true },
    estimatedBudget: { type: Number, default: 0, min: 0 },
    source: { type: String, default: 'Website', trim: true },
    campaign: { type: Schema.Types.ObjectId, ref: 'Campaign' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'Employee' },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    status: { type: String, enum: LEAD_STATUSES, default: 'New' },
    expectedClosingDate: Date,
    notes: { type: [leadNoteSchema], default: [] },
    lastContactedDate: Date,
    nextFollowUpDate: Date,
    followUpReminderSent: { type: Boolean, default: false },
    convertedClient: { type: Schema.Types.ObjectId, ref: 'Client' },
    convertedDeal: { type: Schema.Types.ObjectId, ref: 'Deal' },
    convertedAt: Date,
    previousStatus: { type: String, enum: LEAD_STATUSES },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

leadSchema.index({ status: 1, assignedTo: 1 });
leadSchema.index({ source: 1, createdAt: -1 });
leadSchema.index({ email: 1, phone: 1 });
leadSchema.index({ personName: 'text', companyName: 'text', email: 'text', phone: 'text', leadId: 'text' });

export const Lead = mongoose.models.Lead || mongoose.model<ILead>('Lead', leadSchema);
