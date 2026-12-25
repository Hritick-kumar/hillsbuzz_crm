import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IInvoiceItem {
  description: string;
  hsnSac?: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  invoiceType: 'Tax Invoice' | 'Commercial Invoice' | 'Proforma Invoice' | 'Credit Note' | 'Debit Note';
  client: Types.ObjectId;
  project?: Types.ObjectId;
  quotation?: Types.ObjectId;
  invoiceDate: Date;
  dueDate: Date;
  placeOfSupply: string;
  clientGstin?: string;
  taxType: 'INTRA_STATE' | 'INTER_STATE' | 'EXEMPT' | 'ZERO_RATED' | 'NON_GST';
  items: IInvoiceItem[];
  subtotal: number;
  totalDiscount: number;
  taxableAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  grandTotal: number;
  amountPaid: number;
  outstandingAmount: number;
  status: 'Draft' | 'Sent' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Cancelled';
  isRecurring: boolean;
  recurringFrequency?: 'Monthly' | 'Quarterly' | 'Yearly';
  nextRecurringDate?: Date;
  termsAndConditions?: string;
  notes?: string;
  dueReminderSent?: boolean;
  isDemo?: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceItemSchema = new Schema<IInvoiceItem>(
  {
    description: { type: String, required: true },
    hsnSac: { type: String, default: '998314' },
    quantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    taxableAmount: { type: Number, default: 0 },
    gstRate: { type: Number, default: 18 },
    cgstAmount: { type: Number, default: 0 },
    sgstAmount: { type: Number, default: 0 },
    igstAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
  },
  { _id: true }
);

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    invoiceType: {
      type: String,
      enum: ['Tax Invoice', 'Commercial Invoice', 'Proforma Invoice', 'Credit Note', 'Debit Note'],
      default: 'Tax Invoice',
    },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project' },
    quotation: { type: Schema.Types.ObjectId, ref: 'Quotation' },
    invoiceDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, required: true },
    placeOfSupply: { type: String, default: 'Uttarakhand (05)' },
    clientGstin: String,
    taxType: {
      type: String,
      enum: ['INTRA_STATE', 'INTER_STATE', 'EXEMPT', 'ZERO_RATED', 'NON_GST'],
      default: 'INTRA_STATE',
    },
    items: { type: [invoiceItemSchema], required: true },
    subtotal: { type: Number, required: true },
    totalDiscount: { type: Number, default: 0 },
    taxableAmount: { type: Number, required: true },
    cgstTotal: { type: Number, default: 0 },
    sgstTotal: { type: Number, default: 0 },
    igstTotal: { type: Number, default: 0 },
    totalTax: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    outstandingAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Draft', 'Sent', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled'],
      default: 'Draft',
    },
    isRecurring: { type: Boolean, default: false },
    recurringFrequency: { type: String, enum: ['Monthly', 'Quarterly', 'Yearly'] },
    nextRecurringDate: Date,
    termsAndConditions: String,
    notes: String,
    dueReminderSent: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

invoiceSchema.index({ status: 1, dueDate: 1 });
invoiceSchema.index({ invoiceNumber: 'text' });

export const Invoice = mongoose.models.Invoice || mongoose.model<IInvoice>('Invoice', invoiceSchema);
