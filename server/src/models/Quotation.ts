import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IQuotationItem {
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

export interface IQuotation extends Document {
  quotationNumber: string;
  client: Types.ObjectId;
  deal?: Types.ObjectId;
  title: string;
  serviceDescription?: string;
  taxType: 'INTRA_STATE' | 'INTER_STATE' | 'EXEMPT' | 'ZERO_RATED' | 'NON_GST';
  items: IQuotationItem[];
  subtotal: number;
  totalDiscount: number;
  taxableAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  grandTotal: number;
  validityDate: Date;
  termsAndConditions?: string;
  status: 'Draft' | 'Sent' | 'Accepted' | 'Rejected' | 'Expired';
  sentAt?: Date;
  acceptedAt?: Date;
  convertedProject?: Types.ObjectId;
  convertedInvoice?: Types.ObjectId;
  isDemo?: boolean;
  isDeleted: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const quotationItemSchema = new Schema<IQuotationItem>(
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

const quotationSchema = new Schema<IQuotation>(
  {
    quotationNumber: { type: String, required: true, unique: true, trim: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    deal: { type: Schema.Types.ObjectId, ref: 'Deal' },
    title: { type: String, required: true, trim: true },
    serviceDescription: String,
    taxType: {
      type: String,
      enum: ['INTRA_STATE', 'INTER_STATE', 'EXEMPT', 'ZERO_RATED', 'NON_GST'],
      default: 'INTRA_STATE',
    },
    items: { type: [quotationItemSchema], required: true },
    subtotal: { type: Number, required: true },
    totalDiscount: { type: Number, default: 0 },
    taxableAmount: { type: Number, required: true },
    cgstTotal: { type: Number, default: 0 },
    sgstTotal: { type: Number, default: 0 },
    igstTotal: { type: Number, default: 0 },
    totalTax: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    validityDate: { type: Date, required: true },
    termsAndConditions: String,
    status: {
      type: String,
      enum: ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'],
      default: 'Draft',
    },
    sentAt: Date,
    acceptedAt: Date,
    convertedProject: { type: Schema.Types.ObjectId, ref: 'Project' },
    convertedInvoice: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    isDemo: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

quotationSchema.index({ client: 1, status: 1 });
quotationSchema.index({ quotationNumber: 'text', title: 'text' });

export const Quotation =
  mongoose.models.Quotation || mongoose.model<IQuotation>('Quotation', quotationSchema);
