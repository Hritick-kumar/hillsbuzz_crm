import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IWhatsAppMessage extends Document {
  lead?: Types.ObjectId;
  phone: string;
  direction: 'inbound' | 'outbound';
  messageType: 'template' | 'text' | 'other';
  body: string;
  templateName?: string;
  waMessageId?: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'received' | 'skipped';
  errorMessage?: string;
  sentBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const whatsAppMessageSchema = new Schema<IWhatsAppMessage>(
  {
    lead: { type: Schema.Types.ObjectId, ref: 'Lead', index: true },
    phone: { type: String, required: true, index: true },
    direction: { type: String, enum: ['inbound', 'outbound'], required: true },
    messageType: { type: String, enum: ['template', 'text', 'other'], default: 'text' },
    body: { type: String, required: true },
    templateName: String,
    waMessageId: { type: String, index: true },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read', 'failed', 'received', 'skipped'],
      default: 'sent',
    },
    errorMessage: String,
    sentBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

whatsAppMessageSchema.index({ lead: 1, createdAt: 1 });

export const WhatsAppMessage =
  mongoose.models.WhatsAppMessage ||
  mongoose.model<IWhatsAppMessage>('WhatsAppMessage', whatsAppMessageSchema);
