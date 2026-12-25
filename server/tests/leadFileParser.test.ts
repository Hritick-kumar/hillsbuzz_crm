import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { parseLeadFile } from '../src/utils/leadFileParser';

describe('Smart Lead File Parser', () => {
  it('parses CSV with flexible column headers', () => {
    const csv = 'Full Name,Organization,Mobile,E-mail,Service,Budget\nRohan Verma,Verma Tech,+91-9811122233,rohan@vermatech.in,Web Application Development,₹150000';
    const rows = parseLeadFile(Buffer.from(csv), 'leads.csv', 'text/csv');
    expect(rows.length).toBe(1);
    expect(rows[0].personName).toBe('Rohan Verma');
    expect(rows[0].companyName).toBe('Verma Tech');
    expect(rows[0].phone).toBe('+91-9811122233');
    expect(rows[0].email).toBe('rohan@vermatech.in');
    expect(rows[0].estimatedBudget).toBe(150000);
  });

  it('parses JSON array of leads', () => {
    const json = JSON.stringify([
      { name: 'Aditi Joshi', phone: '9876543210', email: 'aditi@example.com', budget: 50000 },
    ]);
    const rows = parseLeadFile(Buffer.from(json), 'leads.json', 'application/json');
    expect(rows.length).toBe(1);
    expect(rows[0].personName).toBe('Aditi Joshi');
    expect(rows[0].estimatedBudget).toBe(50000);
  });

  it('parses plain text (.txt) key-value blocks', () => {
    const txt = `Name: Kabir Singh\nCompany: Doon Foods\nPhone: +91 9897001122\nEmail: kabir@doonfoods.in\nBudget: 80000`;
    const rows = parseLeadFile(Buffer.from(txt), 'leads.txt', 'text/plain');
    expect(rows.length).toBe(1);
    expect(rows[0].personName).toBe('Kabir Singh');
    expect(rows[0].companyName).toBe('Doon Foods');
    expect(rows[0].email).toBe('kabir@doonfoods.in');
  });

  it('auto-detects header row after title/banner rows in Excel workbooks', () => {
    const aoa = [
      [''],
      ['', 'Lucknow pharmacy website leads'],
      ['', 'Lucknow leads'],
      [''],
      ['', 'Research date: 22 Dec 2026'],
      ['', '200 prospective stores'],
      ['', 'Disclaimer note'],
      ['', 'WhatsApp note'],
      [''],
      ['', '#', 'Medical store / pharmacy', 'Mobile number', 'WhatsApp', 'Website screening', 'Address', 'PIN code'],
      ['', 1, 'AROGYA MEDICALS', '+91 9453555538', 'Open WhatsApp', 'No independent site surfaced', 'Tedhi Pulia, Lucknow', '226021'],
      ['', 2, 'SACHDEVA MEDICAL STORES', '+91 9415425996', 'Open WhatsApp', 'No independent site surfaced', 'Nirala Nagar, Lucknow', '226020'],
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Lucknow leads');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const rows = parseLeadFile(buf, 'lucknow-leads.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(rows.length).toBe(2);
    expect(rows[0].personName).toBe('AROGYA MEDICALS');
    expect(rows[0].phone).toBe('+91 9453555538');
    expect(rows[0].notes).toContain('Tedhi Pulia, Lucknow');
    expect(rows[1].personName).toBe('SACHDEVA MEDICAL STORES');
    expect(rows[1].phone).toBe('+91 9415425996');
  });
});
