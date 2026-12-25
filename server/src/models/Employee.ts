import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IEmployee extends Document {
  employeeId: string;
  user?: Types.ObjectId;
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  department: Types.ObjectId;
  joiningDate: Date;
  employmentType: 'Full-Time' | 'Part-Time' | 'Contract' | 'Intern';
  reportingManager?: Types.ObjectId;
  salaryInfo: {
    basic: number;
    hra: number;
    allowances: number;
    pfEnabled: boolean;
    esiEnabled: boolean;
    ptEnabled: boolean;
    tdsPercent: number;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    panNumber?: string;
  };
  address?: {
    line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
  };
  emergencyContact?: {
    name?: string;
    relationship?: string;
    phone?: string;
  };
  leaveBalance: {
    casual: number;
    sick: number;
    earned: number;
  };
  employmentStatus: 'Active' | 'Probation' | 'On Leave' | 'Resigned' | 'Terminated';
  resignationDate?: Date;
  lastWorkingDate?: Date;
  exitNotes?: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const employeeSchema = new Schema<IEmployee>(
  {
    employeeId: { type: String, required: true, unique: true, trim: true },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    joiningDate: { type: Date, required: true },
    employmentType: {
      type: String,
      enum: ['Full-Time', 'Part-Time', 'Contract', 'Intern'],
      default: 'Full-Time',
    },
    reportingManager: { type: Schema.Types.ObjectId, ref: 'Employee' },
    salaryInfo: {
      type: {
        basic: { type: Number, default: 0 },
        hra: { type: Number, default: 0 },
        allowances: { type: Number, default: 0 },
        pfEnabled: { type: Boolean, default: false },
        esiEnabled: { type: Boolean, default: false },
        ptEnabled: { type: Boolean, default: false },
        tdsPercent: { type: Number, default: 0 },
        bankName: { type: String },
        accountNumber: { type: String },
        ifscCode: { type: String },
        panNumber: { type: String },
      },
      select: false,
      default: () => ({
        basic: 0,
        hra: 0,
        allowances: 0,
        pfEnabled: false,
        esiEnabled: false,
        ptEnabled: false,
        tdsPercent: 0,
      }),
    },
    address: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
    emergencyContact: {
      name: String,
      relationship: String,
      phone: String,
    },
    leaveBalance: {
      casual: { type: Number, default: 12 },
      sick: { type: Number, default: 8 },
      earned: { type: Number, default: 15 },
    },
    employmentStatus: {
      type: String,
      enum: ['Active', 'Probation', 'On Leave', 'Resigned', 'Terminated'],
      default: 'Active',
    },
    resignationDate: Date,
    lastWorkingDate: Date,
    exitNotes: String,
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

employeeSchema.index({ department: 1, employmentStatus: 1 });
employeeSchema.index({ fullName: 'text', email: 'text', employeeId: 'text', designation: 'text' });

export const Employee =
  mongoose.models.Employee || mongoose.model<IEmployee>('Employee', employeeSchema);
