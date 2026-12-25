import mongoose, { Schema, Document } from 'mongoose';

export interface ICompanySetting extends Document {
  companyName: string;
  logoUrl?: string;
  registeredAddress: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  country: string;
  gstin?: string;
  pan?: string;
  cin?: string;
  contactEmail: string;
  phone: string;
  website: string;
  bankDetails: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    ifscCode?: string;
    branch?: string;
    upiId?: string;
  };
  invoiceSettings: {
    prefix: string;
    quotationPrefix: string;
    defaultDueDays: number;
    defaultTerms: string;
  };
  taxSettings: {
    defaultGstRate: number;
    gstRates: number[];
    gstEnabled: boolean;
  };
  financialYear: string;
  services: string[];
  leadSources: string[];
  expenseCategories: string[];
  automationSettings: {
    leadFollowUpDays: number;
    autoCreateProjectTasks: boolean;
    notifyOnOverdueTask: boolean;
    notifyOnDueInvoice: boolean;
  };
  holidays: Array<{ date: string; name: string }>;
  updatedAt: Date;
}

const companySettingSchema = new Schema<ICompanySetting>(
  {
    companyName: { type: String, default: 'HillsBuzz Private Limited' },
    logoUrl: String,
    registeredAddress: { type: String, default: 'Dehradun, Uttarakhand, India' },
    city: { type: String, default: 'Dehradun' },
    state: { type: String, default: 'Uttarakhand' },
    stateCode: { type: String, default: '05' },
    pincode: { type: String, default: '248001' },
    country: { type: String, default: 'India' },
    gstin: { type: String, default: '' },
    pan: { type: String, default: '' },
    cin: { type: String, default: '' },
    contactEmail: { type: String, default: 'contact@hillsbuzz.com' },
    phone: { type: String, default: '+91-XXXXXXXXXX' },
    website: { type: String, default: 'https://hillsbuzz.com' },
    bankDetails: {
      bankName: { type: String, default: '' },
      accountName: { type: String, default: 'HillsBuzz Private Limited' },
      accountNumber: { type: String, default: '' },
      ifscCode: { type: String, default: '' },
      branch: { type: String, default: 'Dehradun' },
      upiId: { type: String, default: '' },
    },
    invoiceSettings: {
      prefix: { type: String, default: 'HB-INV-' },
      quotationPrefix: { type: String, default: 'HB-QTN-' },
      defaultDueDays: { type: Number, default: 15 },
      defaultTerms: {
        type: String,
        default: 'Payment is due within 15 days. Please quote invoice number on all remittances.',
      },
    },
    taxSettings: {
      defaultGstRate: { type: Number, default: 18 },
      gstRates: { type: [Number], default: [0, 5, 12, 18, 28] },
      gstEnabled: { type: Boolean, default: true },
    },
    financialYear: { type: String, default: '2026-27' },
    services: {
      type: [String],
      default: [
        'Website Development',
        'Web Application Development',
        'Mobile Application Development',
        'Custom Software Development',
        'E-commerce Development',
        'UI/UX Design',
        'Backend and API Development',
        'AI and Automation Solutions',
        'IT Consulting',
        'Website Maintenance and Technical Support',
      ],
    },
    leadSources: {
      type: [String],
      default: [
        'Website',
        'Google Business',
        'LinkedIn',
        'Facebook',
        'Instagram',
        'WhatsApp',
        'Cold Email',
        'Referral',
        'Freelancing Platforms',
        'Other',
      ],
    },
    expenseCategories: {
      type: [String],
      default: [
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
      ],
    },
    automationSettings: {
      leadFollowUpDays: { type: Number, default: 3 },
      autoCreateProjectTasks: { type: Boolean, default: true },
      notifyOnOverdueTask: { type: Boolean, default: true },
      notifyOnDueInvoice: { type: Boolean, default: true },
    },
    holidays: {
      type: [{ date: String, name: String }],
      default: [
        { date: '2026-01-26', name: 'Republic Day' },
        { date: '2026-08-15', name: 'Independence Day' },
        { date: '2026-10-02', name: 'Gandhi Jayanti' },
      ],
    },
  },
  { timestamps: true }
);

export const CompanySetting =
  mongoose.models.CompanySetting || mongoose.model<ICompanySetting>('CompanySetting', companySettingSchema);
