import mongoose, { Schema, Document, Types } from 'mongoose';

export const DOCUMENT_TYPES = [
  'Client Contract',
  'Proposal',
  'Quotation',
  'Invoice',
  'Employee Document',
  'Project File',
  'Agreement',
  'Company Document',
  'Receipt',
] as const;

export interface IDocumentRecord extends Document {
  title: string;
  documentType: (typeof DOCUMENT_TYPES)[number];
  fileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 'local' | 'cloudinary' | 's3';
  storagePath: string;
  client?: Types.ObjectId;
  project?: Types.ObjectId;
  employee?: Types.ObjectId;
  isConfidential: boolean;
  allowedRoles: Types.ObjectId[];
  uploadedBy: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocumentRecord>(
  {
    title: { type: String, required: true, trim: true },
    documentType: { type: String, enum: DOCUMENT_TYPES, required: true },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageProvider: { type: String, enum: ['local', 'cloudinary', 's3'], default: 'local' },
    storagePath: { type: String, required: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client' },
    project: { type: Schema.Types.ObjectId, ref: 'Project' },
    employee: { type: Schema.Types.ObjectId, ref: 'Employee' },
    isConfidential: { type: Boolean, default: false },
    allowedRoles: [{ type: Schema.Types.ObjectId, ref: 'Role' }],
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

documentSchema.index({ documentType: 1, client: 1, project: 1 });
documentSchema.index({ title: 'text', originalName: 'text' });

export const DocumentModel =
  mongoose.models.Document || mongoose.model<IDocumentRecord>('Document', documentSchema);
