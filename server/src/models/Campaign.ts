import mongoose, { Schema, Document, Types } from 'mongoose';

export const CAMPAIGN_CHANNELS = [
  'Google Ads',
  'Facebook Ads',
  'Instagram',
  'LinkedIn',
  'Email Marketing',
  'Referral',
  'Organic Search',
] as const;

export interface ICampaign extends Document {
  campaignId: string;
  name: string;
  channel: (typeof CAMPAIGN_CHANNELS)[number];
  targetAudience?: string;
  budget: number;
  actualSpend: number;
  startDate: Date;
  endDate?: Date;
  status: 'Planned' | 'Active' | 'Paused' | 'Completed';
  notes?: string;
  isDemo?: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const campaignSchema = new Schema<ICampaign>(
  {
    campaignId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    channel: { type: String, enum: CAMPAIGN_CHANNELS, required: true },
    targetAudience: String,
    budget: { type: Number, default: 0, min: 0 },
    actualSpend: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true },
    endDate: Date,
    status: { type: String, enum: ['Planned', 'Active', 'Paused', 'Completed'], default: 'Active' },
    notes: String,
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Campaign =
  mongoose.models.Campaign || mongoose.model<ICampaign>('Campaign', campaignSchema);
