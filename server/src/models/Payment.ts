import mongoose, { Schema, Document, Types } from 'mongoose';

export const PAYMENT_METHODS = ['Bank Transfer', 'UPI', 'Cash', 'Payment Gateway', 'Other'] as const;

export interface IPayment extends Document {
  receiptNumber: string;
  client?: Types.ObjectId;
  project?: Types.ObjectId;
  invoice?: Types.ObjectId;
  incomeType: 'Client Payment' | 'Project Payment' | 'Advance Payment' | 'Other Income';
  amount: number;
  paymentDate: Date;
  paymentMethod: (typeof PAYMENT_METHODS)[number];
  referenceNumber?: string;
  notes?: string;
  isDemo?: boolean;
  isDeleted: boolean;
  recordedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client', index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project' },
    invoice: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    incomeType: {
      type: String,
      enum: ['Client Payment', 'Project Payment', 'Advance Payment', 'Other Income'],
      default: 'Client Payment',
    },
    amount: { type: Number, required: true, min: 0.01 },
    paymentDate: { type: Date, required: true, default: Date.now },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'Bank Transfer' },
    referenceNumber: String,
    notes: String,
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

paymentSchema.index({ paymentDate: -1 });

export const Payment = mongoose.models.Payment || mongoose.model<IPayment>('Payment', paymentSchema);
