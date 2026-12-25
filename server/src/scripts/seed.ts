import { connectDatabase, disconnectDatabase } from '../config/database';
import { ensureInitialSetup } from './setupAdmin';
import { Department } from '../models/Department';
import { Employee } from '../models/Employee';
import { User } from '../models/User';
import { Role } from '../models/Role';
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
import { Attendance } from '../models/Attendance';
import { getNextSequence } from '../utils/sequence';
import { calculateGSTTotals } from '../utils/gstCalculator';
import { env } from '../config/env';

const runSeed = async () => {
  await connectDatabase();
  await ensureInitialSetup();

  const existingDemoLead = await Lead.findOne({ isDemo: true });
  if (existingDemoLead) {
    console.log('Demo data already seeded. Skipping duplicate seed.');
    await disconnectDatabase();
    return;
  }

  const devDept = await Department.findOne({ code: 'DEV' });
  const salesDept = await Department.findOne({ code: 'SALES' });
  const hrDept = await Department.findOne({ code: 'HR' });
  const finDept = await Department.findOne({ code: 'FIN' });

  const salesMgrRole = await Role.findOne({ slug: 'sales_manager' });
  const devRole = await Role.findOne({ slug: 'developer' });
  const pmRole = await Role.findOne({ slug: 'project_manager' });

  // Sample Employees
  const emp1 = await Employee.create({
    employeeId: await getNextSequence('employee', 'HB-EMP-'),
    fullName: 'Aarav Rawat (Demo)',
    email: 'aarav.rawat@hillsbuzz.com',
    phone: '+91-9811001101',
    designation: 'Senior Full Stack Developer',
    department: devDept!._id,
    joiningDate: new Date('2025-02-10'),
    employmentType: 'Full-Time',
    salaryInfo: { basic: 45000, hra: 18000, allowances: 12000, pfEnabled: true, esiEnabled: false, ptEnabled: true, tdsPercent: 5 },
    employmentStatus: 'Active',
  });

  const emp2 = await Employee.create({
    employeeId: await getNextSequence('employee', 'HB-EMP-'),
    fullName: 'Priya Bisht (Demo)',
    email: 'priya.bisht@hillsbuzz.com',
    phone: '+91-9811001102',
    designation: 'Sales Manager',
    department: salesDept!._id,
    joiningDate: new Date('2025-01-15'),
    employmentType: 'Full-Time',
    salaryInfo: { basic: 40000, hra: 16000, allowances: 10000, pfEnabled: true, esiEnabled: false, ptEnabled: true, tdsPercent: 5 },
    employmentStatus: 'Active',
  });

  const emp3 = await Employee.create({
    employeeId: await getNextSequence('employee', 'HB-EMP-'),
    fullName: 'Rohan Negi (Demo)',
    email: 'rohan.negi@hillsbuzz.com',
    phone: '+91-9811001103',
    designation: 'Project Manager',
    department: devDept!._id,
    joiningDate: new Date('2025-03-01'),
    employmentType: 'Full-Time',
    salaryInfo: { basic: 50000, hra: 20000, allowances: 15000, pfEnabled: true, esiEnabled: false, ptEnabled: true, tdsPercent: 10 },
    employmentStatus: 'Active',
  });

  // Create demo user accounts for Sales Manager & Developer (using dev password)
  const demoPassword = env.INITIAL_ADMIN_PASSWORD || 'DemoUser@2026!';
  if (salesMgrRole) {
    const u = await User.create({
      name: emp2.fullName,
      email: emp2.email,
      password: demoPassword,
      role: salesMgrRole._id,
      employee: emp2._id,
      isActive: true,
    });
    emp2.user = u._id as never;
    await emp2.save();
  }
  if (devRole) {
    const u = await User.create({
      name: emp1.fullName,
      email: emp1.email,
      password: demoPassword,
      role: devRole._id,
      employee: emp1._id,
      isActive: true,
    });
    emp1.user = u._id as never;
    await emp1.save();
  }
  if (pmRole) {
    const u = await User.create({
      name: emp3.fullName,
      email: emp3.email,
      password: demoPassword,
      role: pmRole._id,
      employee: emp3._id,
      isActive: true,
    });
    emp3.user = u._id as never;
    await emp3.save();
  }

  // Attendance today
  const todayStr = new Date().toISOString().slice(0, 10);
  await Attendance.create([
    { employee: emp1._id, date: todayStr, checkIn: new Date(), status: 'Present' },
    { employee: emp2._id, date: todayStr, checkIn: new Date(), status: 'Present' },
    { employee: emp3._id, date: todayStr, checkIn: new Date(), status: 'Present' },
  ]);

  // Campaigns
  const camp1 = await Campaign.create({
    campaignId: await getNextSequence('campaign', 'HB-CMP-'),
    name: 'Uttarakhand Enterprise Web Drive (Demo)',
    channel: 'Google Ads',
    targetAudience: 'SMEs & Hospitality in Dehradun & Rishikesh',
    budget: 50000,
    actualSpend: 38000,
    startDate: new Date('2026-01-01'),
    status: 'Active',
    isDemo: true,
  });

  // Leads
  await Lead.create([
    {
      leadId: await getNextSequence('lead', 'HB-LEAD-'),
      personName: 'Vikram Joshi (Demo)',
      companyName: 'Himalayan Eco Resorts',
      email: 'vikram@himalayaneco.example.com',
      phone: '+91-9897001001',
      city: 'Dehradun',
      country: 'India',
      requiredService: 'Web Application Development',
      estimatedBudget: 250000,
      source: 'Google Business',
      campaign: camp1._id,
      assignedTo: emp2._id,
      priority: 'High',
      status: 'Qualified',
      nextFollowUpDate: new Date(Date.now() + 2 * 86400000),
      isDemo: true,
    },
    {
      leadId: await getNextSequence('lead', 'HB-LEAD-'),
      personName: 'Sarah Jenkins (Demo)',
      companyName: 'Alpine Wellness UK',
      email: 'sarah@alpinewellness.example.com',
      phone: '+44-7700900123',
      city: 'London',
      country: 'United Kingdom',
      requiredService: 'E-commerce Development',
      estimatedBudget: 420000,
      source: 'LinkedIn',
      assignedTo: emp2._id,
      priority: 'Urgent',
      status: 'Proposal Sent',
      nextFollowUpDate: new Date(Date.now() + 86400000),
      isDemo: true,
    },
    {
      leadId: await getNextSequence('lead', 'HB-LEAD-'),
      personName: 'Ankit Sharma (Demo)',
      companyName: 'Doon MedTech Labs',
      email: 'ankit@doonmedtech.example.com',
      phone: '+91-9897001003',
      city: 'Dehradun',
      country: 'India',
      requiredService: 'AI and Automation Solutions',
      estimatedBudget: 180000,
      source: 'Referral',
      assignedTo: emp2._id,
      priority: 'Medium',
      status: 'New',
      isDemo: true,
    },
  ]);

  // Clients
  const client1 = await Client.create({
    clientId: await getNextSequence('client', 'HB-CLT-'),
    name: 'Garhwal Organics Pvt Ltd (Demo)',
    primaryContactName: 'Meera Kandpal',
    email: 'meera@garhwalorganics.example.com',
    phone: '+91-9412002001',
    country: 'India',
    billingAddress: { line1: 'Rajpur Road', city: 'Dehradun', state: 'Uttarakhand', pincode: '248001', country: 'India' },
    gstin: '05AABCG1234F1Z5',
    clientType: 'Indian Client',
    accountManager: emp2._id,
    status: 'Active',
    isDemo: true,
  });

  await Contact.create({
    client: client1._id,
    name: 'Meera Kandpal',
    designation: 'Managing Director',
    email: client1.email,
    phone: client1.phone,
    isPrimary: true,
  });

  const client2 = await Client.create({
    clientId: await getNextSequence('client', 'HB-CLT-'),
    name: 'Nordic Cloud Systems (Demo)',
    primaryContactName: 'Erik Lindqvist',
    email: 'erik@nordiccloud.example.com',
    phone: '+46-701234567',
    country: 'Sweden',
    billingAddress: { line1: 'Sveavägen 44', city: 'Stockholm', country: 'Sweden' },
    clientType: 'International Client',
    accountManager: emp2._id,
    status: 'Active',
    isDemo: true,
  });

  // Deals
  const deal1 = await Deal.create({
    dealId: await getNextSequence('deal', 'HB-DEAL-'),
    title: 'D2C E-commerce Platform & ERP Sync (Demo)',
    client: client1._id,
    value: 320000,
    assignedTo: emp2._id,
    probability: 100,
    stage: 'Won',
    serviceCategory: 'E-commerce Development',
    wonAt: new Date(),
    isDemo: true,
  });

  await Deal.create({
    dealId: await getNextSequence('deal', 'HB-DEAL-'),
    title: 'SaaS Analytics Portal MVP (Demo)',
    client: client2._id,
    value: 550000,
    assignedTo: emp2._id,
    probability: 70,
    stage: 'Negotiation',
    serviceCategory: 'Web Application Development',
    isDemo: true,
  });

  // Quotation
  const qtnCalc = calculateGSTTotals({
    items: [
      { description: 'Custom E-commerce Web Application', hsnSac: '998314', quantity: 1, unitPrice: 250000, gstRate: 18 },
      { description: 'Payment & Shipping API Integration', hsnSac: '998314', quantity: 1, unitPrice: 50000, gstRate: 18 },
    ],
    taxType: 'INTRA_STATE',
  });
  await Quotation.create({
    quotationNumber: await getNextSequence('quotation', 'HB-QTN-2026-'),
    client: client1._id,
    deal: deal1._id,
    title: 'D2C E-commerce Platform Proposal (Demo)',
    taxType: 'INTRA_STATE',
    items: qtnCalc.items,
    subtotal: qtnCalc.subtotal,
    totalDiscount: qtnCalc.totalDiscount,
    taxableAmount: qtnCalc.taxableAmount,
    cgstTotal: qtnCalc.cgstTotal,
    sgstTotal: qtnCalc.sgstTotal,
    igstTotal: qtnCalc.igstTotal,
    totalTax: qtnCalc.totalTax,
    grandTotal: qtnCalc.grandTotal,
    validityDate: new Date(Date.now() + 30 * 86400000),
    status: 'Accepted',
    isDemo: true,
  });

  // Project & Tasks
  const project1 = await Project.create({
    projectId: await getNextSequence('project', 'HB-PRJ-'),
    name: 'Garhwal Organics D2C Portal (Demo)',
    client: client1._id,
    deal: deal1._id,
    description: 'Full-stack React + Node.js e-commerce platform with inventory management',
    serviceType: 'E-commerce Development',
    projectManager: emp3._id,
    assignedEmployees: [emp1._id, emp3._id],
    startDate: new Date('2026-11-01'),
    deadline: new Date(Date.now() + 25 * 86400000),
    budget: 200000,
    projectValue: 320000,
    status: 'In Progress',
    priority: 'High',
    progress: 50,
    isDemo: true,
  });

  await Task.create([
    {
      taskId: await getNextSequence('task', 'HB-TSK-'),
      title: 'Design Product Catalog & Cart UI (Demo)',
      project: project1._id,
      assignedTo: emp1._id,
      status: 'Completed',
      priority: 'High',
      estimatedHours: 16,
      completedAt: new Date(),
      isDemo: true,
    },
    {
      taskId: await getNextSequence('task', 'HB-TSK-'),
      title: 'Implement Razorpay Checkout & GST Invoice Hook (Demo)',
      project: project1._id,
      assignedTo: emp1._id,
      status: 'In Progress',
      priority: 'Urgent',
      dueDate: new Date(Date.now() + 5 * 86400000),
      estimatedHours: 20,
      isDemo: true,
    },
  ]);

  // Invoice & Payment
  const invCalc = calculateGSTTotals({
    items: [
      { description: 'Phase 1 Milestone — E-commerce Architecture & UI', hsnSac: '998314', quantity: 1, unitPrice: 150000, gstRate: 18 },
    ],
    taxType: 'INTRA_STATE',
  });
  const invoice1 = await Invoice.create({
    invoiceNumber: await getNextSequence('invoice', 'HB-INV-2026-'),
    invoiceType: 'Tax Invoice',
    client: client1._id,
    project: project1._id,
    invoiceDate: new Date(),
    dueDate: new Date(Date.now() + 15 * 86400000),
    placeOfSupply: 'Uttarakhand (05)',
    clientGstin: client1.gstin,
    taxType: 'INTRA_STATE',
    items: invCalc.items,
    subtotal: invCalc.subtotal,
    totalDiscount: invCalc.totalDiscount,
    taxableAmount: invCalc.taxableAmount,
    cgstTotal: invCalc.cgstTotal,
    sgstTotal: invCalc.sgstTotal,
    igstTotal: invCalc.igstTotal,
    totalTax: invCalc.totalTax,
    grandTotal: invCalc.grandTotal,
    amountPaid: 100000,
    outstandingAmount: invCalc.grandTotal - 100000,
    status: 'Partially Paid',
    isDemo: true,
  });

  await Payment.create({
    receiptNumber: await getNextSequence('payment', 'HB-RCP-'),
    client: client1._id,
    project: project1._id,
    invoice: invoice1._id,
    incomeType: 'Project Payment',
    amount: 100000,
    paymentDate: new Date(),
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'NEFT20261201001',
    isDemo: true,
  });

  // Expenses
  await Expense.create([
    {
      expenseId: await getNextSequence('expense', 'HB-EXP-'),
      title: 'AWS Cloud Hosting & MongoDB Atlas (Demo)',
      category: 'Hosting and Domains',
      amount: 14500,
      expenseDate: new Date(),
      paidByType: 'Company',
      paymentMethod: 'Bank Transfer',
      vendor: 'Amazon Web Services',
      status: 'Approved',
      isDemo: true,
    },
    {
      expenseId: await getNextSequence('expense', 'HB-EXP-'),
      title: 'Client Visit Travel — Dehradun to Delhi (Demo)',
      category: 'Travel',
      amount: 6800,
      expenseDate: new Date(),
      paidByType: 'Director',
      paidByName: 'Director 1',
      paymentMethod: 'UPI',
      status: 'Approved',
      isDemo: true,
    },
  ]);

  // Support Ticket
  await SupportTicket.create({
    ticketId: await getNextSequence('ticket', 'HB-TKT-'),
    subject: 'Configure Staging Domain SSL Certificate (Demo)',
    description: 'Need HTTPS SSL setup on staging.garhwalorganics.example.com',
    category: 'Server/Hosting',
    priority: 'High',
    status: 'In Progress',
    client: client1._id,
    project: project1._id,
    assignedTo: emp1._id,
    isDemo: true,
  });

  console.log('HillsBuzz CRM demo data seeded successfully!');
  console.log(`Super Admin: ${env.INITIAL_ADMIN_EMAIL}`);
  console.log(`Demo Roles: Sales Manager (${emp2.email}), Developer (${emp1.email}), PM (${emp3.email})`);
  await disconnectDatabase();
};

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
