import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAttendance extends Document {
  employee: Types.ObjectId;
  date: string; // YYYY-MM-DD in Asia/Kolkata
  checkIn?: Date;
  checkOut?: Date;
  workHours: number;
  status: 'Present' | 'Half Day' | 'Absent' | 'On Leave' | 'Holiday' | 'Weekend';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSchema = new Schema<IAttendance>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    checkIn: Date,
    checkOut: Date,
    workHours: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Present', 'Half Day', 'Absent', 'On Leave', 'Holiday', 'Weekend'],
      default: 'Present',
    },
    notes: String,
  },
  { timestamps: true }
);

attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export const Attendance =
  mongoose.models.Attendance || mongoose.model<IAttendance>('Attendance', attendanceSchema);
