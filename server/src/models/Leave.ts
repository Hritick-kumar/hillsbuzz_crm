import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ILeave extends Document {
  employee: Types.ObjectId;
  leaveType: 'Casual' | 'Sick' | 'Earned' | 'Unpaid' | 'Maternity/Paternity';
  startDate: Date;
  endDate: Date;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  approver?: Types.ObjectId;
  approverNotes?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const leaveSchema = new Schema<ILeave>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    leaveType: {
      type: String,
      enum: ['Casual', 'Sick', 'Earned', 'Unpaid', 'Maternity/Paternity'],
      required: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    days: { type: Number, required: true, min: 0.5 },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
      default: 'Pending',
    },
    approver: { type: Schema.Types.ObjectId, ref: 'User' },
    approverNotes: String,
    approvedAt: Date,
  },
  { timestamps: true }
);

export const Leave = mongoose.models.Leave || mongoose.model<ILeave>('Leave', leaveSchema);
