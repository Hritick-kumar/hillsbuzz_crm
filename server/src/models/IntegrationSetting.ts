import mongoose, { Schema, Document } from 'mongoose';

export interface IIntegrationSetting extends Document {
  key: 'smtp' | 'gmail' | 'whatsapp' | 'msg91' | 'google_calendar' | 'storage' | 'payment_gateway';
  name: string;
  isEnabled: boolean;
  config: Record<string, unknown>;
  updatedAt: Date;
}

const integrationSettingSchema = new Schema<IIntegrationSetting>(
  {
    key: {
      type: String,
      enum: ['smtp', 'gmail', 'whatsapp', 'msg91', 'google_calendar', 'storage', 'payment_gateway'],
      required: true,
      unique: true,
    },
    name: { type: String, required: true },
    isEnabled: { type: Boolean, default: false },
    config: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const IntegrationSetting =
  mongoose.models.IntegrationSetting ||
  mongoose.model<IIntegrationSetting>('IntegrationSetting', integrationSettingSchema);
