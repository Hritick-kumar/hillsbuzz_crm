import mongoose, { Schema, Document, Types } from 'mongoose';
import { PAYMENT_METHODS } from './Payment';

export const EXPENSE_CATEGORIES = [
  'Software Subscriptions',
  'Hosting and Domains',
  'Marketing',
  'Employee Expenses',
  'Office Expenses',
  'Travel',
  'Hardware',
  'Internet',
  'Professional Fees',
  'Other Expenses',
] as const;

export interface IExpense extends Document {
  expenseId: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: Date;
  paidByType: 'Company' | 'Director';
  paidByName?: string;
  paymentMethod: (typeof PAYMENT_METHODS)[number];
  vendor?: string;
  project?: Types.ObjectId;
  receiptUrl?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  notes?: string;
  isDemo?: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    expenseId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    expenseDate: { type: Date, required: true, default: Date.now },
    paidByType: { type: String, enum: ['Company', 'Director'], default: 'Company' },
    paidByName: String,
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'Bank Transfer' },
    vendor: String,
    project: { type: Schema.Types.ObjectId, ref: 'Project' },
    receiptUrl: String,
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    notes: String,
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

expenseSchema.index({ expenseDate: -1, category: 1, status: 1 });

export const Expense = mongoose.models.Expense || mongoose.model<IExpense>('Expense', expenseSchema);
