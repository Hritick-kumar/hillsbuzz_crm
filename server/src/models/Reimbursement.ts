import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IReimbursement extends Document {
  reimbursementId: string;
  employee: Types.ObjectId;
  title: string;
  category: string;
  amount: number;
  expenseDate: Date;
  description?: string;
  receiptUrl?: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Paid';
  approver?: Types.ObjectId;
  approverNotes?: string;
  approvedAt?: Date;
  paidAt?: Date;
  paymentReference?: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const reimbursementSchema = new Schema<IReimbursement>(
  {
    reimbursementId: { type: String, required: true, unique: true, trim: true },
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    expenseDate: { type: Date, required: true },
    description: String,
    receiptUrl: String,
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Paid'],
      default: 'Pending',
    },
    approver: { type: Schema.Types.ObjectId, ref: 'User' },
    approverNotes: String,
    approvedAt: Date,
    paidAt: Date,
    paymentReference: String,
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Reimbursement =
  mongoose.models.Reimbursement || mongoose.model<IReimbursement>('Reimbursement', reimbursementSchema);
