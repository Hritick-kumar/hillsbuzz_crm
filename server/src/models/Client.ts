import mongoose, { Schema, Document, Types } from 'mongoose';

export const CLIENT_TYPES = [
  'Indian Client',
  'International Client',
  'Individual',
  'Business',
  'Agency',
  'Enterprise',
] as const;

export interface IClient extends Document {
  clientId: string;
  name: string;
  registrationDetails?: string;
  primaryContactName: string;
  email: string;
  phone: string;
  whatsapp?: string;
  billingAddress: {
    line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country: string;
  };
  serviceAddress?: {
    line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
  };
  country: string;
  gstin?: string;
  pan?: string;
  website?: string;
  industry?: string;
  clientType: (typeof CLIENT_TYPES)[number];
  accountManager?: Types.ObjectId;
  status: 'Active' | 'Inactive' | 'On Hold' | 'Churned';
  internalNotes?: string;
  leadSource?: Types.ObjectId;
  isDemo?: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clientSchema = new Schema<IClient>(
  {
    clientId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    registrationDetails: { type: String, trim: true },
    primaryContactName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: { type: String, trim: true },
    billingAddress: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
    serviceAddress: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
      country: String,
    },
    country: { type: String, default: 'India', trim: true },
    gstin: { type: String, uppercase: true, trim: true },
    pan: { type: String, uppercase: true, trim: true },
    website: { type: String, trim: true },
    industry: { type: String, trim: true },
    clientType: { type: String, enum: CLIENT_TYPES, default: 'Indian Client' },
    accountManager: { type: Schema.Types.ObjectId, ref: 'Employee' },
    status: { type: String, enum: ['Active', 'Inactive', 'On Hold', 'Churned'], default: 'Active' },
    internalNotes: String,
    leadSource: { type: Schema.Types.ObjectId, ref: 'Lead' },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

clientSchema.index({ status: 1, clientType: 1 });
clientSchema.index({ name: 'text', primaryContactName: 'text', email: 'text', clientId: 'text', gstin: 'text' });

export const Client = mongoose.models.Client || mongoose.model<IClient>('Client', clientSchema);
