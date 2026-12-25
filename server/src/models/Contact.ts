import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IContact extends Document {
  client: Types.ObjectId;
  name: string;
  designation?: string;
  email: string;
  phone: string;
  whatsapp?: string;
  isPrimary: boolean;
  notes?: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const contactSchema = new Schema<IContact>(
  {
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    name: { type: String, required: true, trim: true },
    designation: { type: String, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: { type: String, trim: true },
    isPrimary: { type: Boolean, default: false },
    notes: String,
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Contact = mongoose.models.Contact || mongoose.model<IContact>('Contact', contactSchema);
