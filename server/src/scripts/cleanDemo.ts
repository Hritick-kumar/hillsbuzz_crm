import { connectDatabase, disconnectDatabase } from '../config/database';
import { Lead } from '../models/Lead';
import { Client } from '../models/Client';
import { Contact } from '../models/Contact';
import { Deal } from '../models/Deal';
import { Quotation } from '../models/Quotation';
import { Project } from '../models/Project';
import { Task } from '../models/Task';
import { Invoice } from '../models/Invoice';
import { Payment } from '../models/Payment';
import { Expense } from '../models/Expense';
import { SupportTicket } from '../models/SupportTicket';
import { Campaign } from '../models/Campaign';
import { Employee } from '../models/Employee';
import { Attendance } from '../models/Attendance';
import { User } from '../models/User';
import { ActivityLog } from '../models/ActivityLog';
import { Notification } from '../models/Notification';

export const cleanDemoData = async () => {
  await connectDatabase();

  const demoEmails = [
    'aarav.rawat@hillsbuzz.com',
    'priya.bisht@hillsbuzz.com',
    'rohan.negi@hillsbuzz.com',
  ];

  const demoClients = await Client.find({ isDemo: true }).select('_id');
  const demoClientIds = demoClients.map((c) => c._id);

  const demoEmployees = await Employee.find({
    $or: [{ fullName: /\(Demo\)/i }, { email: { $in: demoEmails } }],
  }).select('_id');
  const demoEmployeeIds = demoEmployees.map((e) => e._id);

  await Promise.all([
    Lead.deleteMany({ isDemo: true }),
    Contact.deleteMany({ client: { $in: demoClientIds } }),
    Client.deleteMany({ isDemo: true }),
    Deal.deleteMany({ isDemo: true }),
    Quotation.deleteMany({ isDemo: true }),
    Task.deleteMany({ isDemo: true }),
    Project.deleteMany({ isDemo: true }),
    Invoice.deleteMany({ isDemo: true }),
    Payment.deleteMany({ isDemo: true }),
    Expense.deleteMany({ isDemo: true }),
    SupportTicket.deleteMany({ isDemo: true }),
    Campaign.deleteMany({ isDemo: true }),
    Attendance.deleteMany({ employee: { $in: demoEmployeeIds } }),
    Employee.deleteMany({ _id: { $in: demoEmployeeIds } }),
    User.deleteMany({ email: { $in: demoEmails } }),
    ActivityLog.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  console.log('All demo records removed cleanly.');
  await disconnectDatabase();
};

if (require.main === module) {
  cleanDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Failed to clean demo data:', err);
      process.exit(1);
    });
}
