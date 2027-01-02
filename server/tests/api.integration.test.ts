import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { ensureInitialSetup } from '../src/scripts/setupAdmin';
import { Role } from '../src/models/Role';
import { User } from '../src/models/User';
import { Department } from '../src/models/Department';
import { env } from '../src/config/env';

let adminToken = '';
let adminRefresh = '';
let devToken = '';
let createdLeadId = '';
let createdClientId = '';
let createdDealId = '';
let createdProjectId = '';
let createdInvoiceId = '';
let createdEmployeeId = '';
let createdLeaveId = '';

beforeAll(async () => {
  await connectDatabase(env.MONGODB_TEST_URI);
  await mongoose.connection.dropDatabase();
  await ensureInitialSetup();

  // Create a Developer user to test RBAC restrictions
  const devRole = await Role.findOne({ slug: 'developer' });
  await User.create({
    name: 'Test Developer',
    email: 'dev.test@hillsbuzz.com',
    password: 'DevPassword@2026!',
    role: devRole!._id,
    isActive: true,
  });
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

describe('HillsBuzz CRM Integration API Suite', () => {
  it('Auth: rejects invalid login and accepts valid Super Admin login', async () => {
    const bad = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: env.INITIAL_ADMIN_EMAIL, password: 'WrongPassword123' });
    expect(bad.status).toBe(401);

    const good = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: env.INITIAL_ADMIN_EMAIL,
        password: env.INITIAL_ADMIN_PASSWORD || 'HillsBuzz@2026!',
      });
    expect(good.status).toBe(200);
    expect(good.body.data.accessToken).toBeTruthy();
    adminToken = good.body.data.accessToken;
    adminRefresh = good.body.data.refreshToken;

    const devLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'dev.test@hillsbuzz.com', password: 'DevPassword@2026!' });
    expect(devLogin.status).toBe(200);
    devToken = devLogin.body.data.accessToken;
  });

  it('Auth: rejects unauthenticated access & enforces RBAC on restricted modules', async () => {
    const unauth = await request(app).get('/api/v1/leads');
    expect(unauth.status).toBe(401);

    // Developer should be forbidden from accessing Payroll and Finance
    const devPayroll = await request(app)
      .get('/api/v1/hr/payroll')
      .set('Authorization', `Bearer ${devToken}`);
    expect(devPayroll.status).toBe(403);

    const devFinance = await request(app)
      .get('/api/v1/finance/summary')
      .set('Authorization', `Bearer ${devToken}`);
    expect(devFinance.status).toBe(403);
  });

  it('Auth: refreshes token and supports forgot/reset password', async () => {
    const ref = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: adminRefresh });
    expect(ref.status).toBe(200);
    expect(ref.body.data.accessToken).toBeTruthy();
    adminToken = ref.body.data.accessToken;

    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'dev.test@hillsbuzz.com' });
    expect(forgot.status).toBe(200);
    const resetToken = forgot.body.data.resetToken;
    expect(resetToken).toBeTruthy();

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'NewDevPassword@2026!' });
    expect(reset.status).toBe(200);
    // Password reset invalidates the earlier token. Exercise role checks with a valid session.
    const login = await request(app).post('/api/v1/auth/login')
      .send({ email: 'dev.test@hillsbuzz.com', password: 'NewDevPassword@2026!' }).expect(200);
    devToken = login.body.data.accessToken;
  });

  it('Leads: creates, searches, filters, and converts a lead to Client & Deal', async () => {
    const createRes = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        personName: 'Ramesh Negi',
        companyName: 'Negi Digital',
        email: 'ramesh@negidigital.in',
        phone: '+91-9876543210',
        requiredService: 'Web Application Development',
        estimatedBudget: 150000,
        source: 'Website',
      });
    expect(createRes.status).toBe(201);
    createdLeadId = createRes.body.data._id;

    const listRes = await request(app)
      .get('/api/v1/leads?search=Ramesh')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const convertRes = await request(app)
      .post(`/api/v1/leads/${createdLeadId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(convertRes.status).toBe(200);
    createdClientId = convertRes.body.data.client._id;
    createdDealId = convertRes.body.data.deal._id;
    expect(createdClientId).toBeTruthy();
    expect(createdDealId).toBeTruthy();
  });

  it('Clients: adds a second contact and retrieves 360 profile', async () => {
    const addContact = await request(app)
      .post(`/api/v1/clients/${createdClientId}/contacts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Anita Negi',
        email: 'anita@negidigital.in',
        phone: '+91-9876543211',
        designation: 'CTO',
      });
    expect(addContact.status).toBe(201);

    const profile = await request(app)
      .get(`/api/v1/clients/${createdClientId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(profile.status).toBe(200);
    expect(profile.body.data.contacts.length).toBe(2);
  });

  it('Deals & Projects: converts deal to project and updates task progress', async () => {
    const conv = await request(app)
      .post(`/api/v1/deals/${createdDealId}/convert-to-project`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(conv.status).toBe(201);
    createdProjectId = conv.body.data.project._id;

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'API Unit Test Task',
        project: createdProjectId,
        priority: 'High',
      });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data._id;

    const upd = await request(app)
      .put(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Completed' });
    expect(upd.status).toBe(200);
  });

  it('Invoices & Finance: creates GST invoice, generates PDF, and records partial + full payment', async () => {
    const invRes = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        client: createdClientId,
        project: createdProjectId,
        taxType: 'INTRA_STATE',
        dueDate: new Date(Date.now() + 10 * 86400000).toISOString(),
        items: [{ description: 'Milestone 1', quantity: 1, unitPrice: 100000, gstRate: 18 }],
      });
    expect(invRes.status).toBe(201);
    expect(invRes.body.data.grandTotal).toBe(118000);
    createdInvoiceId = invRes.body.data._id;

    const pdfRes = await request(app)
      .get(`/api/v1/invoices/${createdInvoiceId}/pdf`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Partial payment
    const pay1 = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ invoice: createdInvoiceId, amount: 50000, paymentMethod: 'UPI' });
    expect(pay1.status).toBe(201);

    const invAfterPartial = await request(app)
      .get(`/api/v1/invoices/${createdInvoiceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invAfterPartial.body.data.status).toBe('Partially Paid');
    expect(invAfterPartial.body.data.outstandingAmount).toBe(68000);

    // Remaining payment
    const pay2 = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ invoice: createdInvoiceId, amount: 68000, paymentMethod: 'Bank Transfer' });
    expect(pay2.status).toBe(201);

    const invAfterFull = await request(app)
      .get(`/api/v1/invoices/${createdInvoiceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invAfterFull.body.data.status).toBe('Paid');
    expect(invAfterFull.body.data.outstandingAmount).toBe(0);
  });

  it('HR: creates employee, attendance check-in/out, leave request & approval', async () => {
    const dept = await Department.findOne({ code: 'DEV' });
    const empRes = await request(app)
      .post('/api/v1/hr/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Kiran Pant',
        email: 'kiran@hillsbuzz.com',
        phone: '+91-9811223344',
        designation: 'Backend Engineer',
        department: String(dept!._id),
        joiningDate: '2026-01-10',
        salaryInfo: { basic: 40000, hra: 15000, allowances: 5000, pfEnabled: true, tdsPercent: 5 },
      });
    expect(empRes.status).toBe(201);
    createdEmployeeId = empRes.body.data._id;

    const ci = await request(app)
      .post('/api/v1/hr/attendance/check-in')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employee: createdEmployeeId });
    expect(ci.status).toBe(200);

    const co = await request(app)
      .post('/api/v1/hr/attendance/check-out')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employee: createdEmployeeId });
    expect(co.status).toBe(200);

    const leaveRes = await request(app)
      .post('/api/v1/hr/leaves')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employee: createdEmployeeId,
        leaveType: 'Casual',
        startDate: '2026-12-20',
        endDate: '2026-12-21',
        reason: 'Personal work',
      });
    expect(leaveRes.status).toBe(201);
    createdLeaveId = leaveRes.body.data._id;

    const approveRes = await request(app)
      .patch(`/api/v1/hr/leaves/${createdLeaveId}/decision`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('Approved');
  });

  it('Dashboard & Reports: returns live aggregated database metrics', async () => {
    const dash = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.businessOverview.totalRevenue).toBe(118000);
    expect(dash.body.data.businessOverview.totalClients).toBe(1);
  });

  it('WhatsApp Webhook: verifies Meta hub.mode & hub.verify_token challenge', async () => {
    const res = await request(app).get(
      '/api/v1/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=hillsbuzz_wa_verify_2026&hub.challenge=98765'
    );
    expect(res.status).toBe(200);
    expect(res.text).toBe('98765');
  });

  it('Reopens a conversion, restores trash and protects linked projects', async () => {
    const auth = 'Bearer ' + adminToken;
    const base = '/api/v1/';
    const created = await request(app).post(base + 'leads').set('Authorization', auth).send({
      personName: 'Test Reversal', phone: '9991234001', source: 'Website',
      requiredService: 'Website Development', status: 'Qualified',
    }).expect(201);
    const path = base + 'leads/' + created.body.data._id;
    const converted = await request(app).post(path + '/convert').set('Authorization', auth).send({}).expect(200);
    const pair = { client: converted.body.data.client._id, deal: converted.body.data.deal._id };
    const client = base + 'clients/' + pair.client;
    const deal = base + 'deals/' + pair.deal;
    await request(app).put(client).set('Authorization', auth).send({ status: 'On Hold' }).expect(200);
    await request(app).put(deal).set('Authorization', auth).send({ stage: 'Negotiation' }).expect(200);
    await request(app).post(path + '/revert').set('Authorization', 'Bearer ' + devToken).send(pair).expect(403);
    await request(app).post(path + '/revert').set('Authorization', auth).send({ ...pair, deal: pair.client }).expect(409);
    const result = await request(app).post(path + '/revert').set('Authorization', auth).send(pair).expect(200);
    expect(result.body.data.status).toBe('Qualified');
    await request(app).post(path + '/revert').set('Authorization', auth).send(pair).expect(409);
    const reopened = await request(app).get(path).set('Authorization', auth).expect(200);
    expect(reopened.body.data.lead.convertedClient).toBeUndefined();
    await request(app).delete(path).set('Authorization', auth).expect(200);
    for (const url of [path, client, deal]) {
      const [section, id] = url.slice(base.length).split('/');
      const trash = await request(app).get(base + section + '/trash').set('Authorization', auth).expect(200);
      expect(trash.body.data.some((row: { _id: string }) => row._id === id)).toBe(true);
      await request(app).post(url + '/restore').set('Authorization', auth).expect(200);
      await request(app).post(url + '/restore').set('Authorization', auth).expect(404);
    }
    const profile = await request(app).get(client).set('Authorization', auth).expect(200);
    expect(profile.body.data.client.status).toBe('On Hold');
    expect(profile.body.data.deals[0].stage).toBe('Negotiation');
    await request(app).delete(deal).set('Authorization', auth).expect(200);
    await request(app).delete(client).set('Authorization', auth).expect(200);
    const second = await request(app).post(path + '/convert').set('Authorization', auth).send({}).expect(200);
    const updated = { client: second.body.data.client._id, deal: second.body.data.deal._id };
    await request(app).post(base + 'deals/' + updated.deal + '/convert-to-project').set('Authorization', auth).send({}).expect(201);
    await request(app).post(path + '/revert').set('Authorization', auth).send(updated).expect(409);
    await request(app).get(base + 'clients/' + updated.client).set('Authorization', auth).expect(200);
  });
});
