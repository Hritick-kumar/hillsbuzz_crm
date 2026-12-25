import PDFDocument from 'pdfkit';
import { IInvoice } from '../models/Invoice';
import { IQuotation } from '../models/Quotation';
import { IClient } from '../models/Client';
import { ICompanySetting } from '../models/CompanySetting';
import { IPayroll } from '../models/Payroll';
import { IEmployee } from '../models/Employee';

const formatINR = (amount: number): string => {
  return `INR ${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDateIN = (date?: Date | string): string => {
  if (!date) return '-';
  const d = new Date(date);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

const buildPDFBuffer = (draw: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    draw(doc);
    doc.end();
  });
};

export const generateInvoicePDF = async (
  invoice: IInvoice & { client: IClient },
  company: ICompanySetting
): Promise<Buffer> => {
  return buildPDFBuffer((doc) => {
    // Header
    doc.fontSize(18).font('Helvetica-Bold').fillColor('#1e293b').text(company.companyName || 'HillsBuzz Private Limited');
    doc.fontSize(9).font('Helvetica').fillColor('#475569');
    doc.text(company.registeredAddress || 'Dehradun, Uttarakhand, India');
    if (company.gstin) doc.text(`GSTIN: ${company.gstin}   |   PAN: ${company.pan || '-'}`);
    doc.text(`Email: ${company.contactEmail}   |   Web: ${company.website}`);

    doc.moveUp(3);
    doc.fontSize(16).font('Helvetica-Bold').fillColor('#2563eb').text(invoice.invoiceType.toUpperCase(), { align: 'right' });
    doc.fontSize(10).font('Helvetica').fillColor('#1e293b').text(`No: ${invoice.invoiceNumber}`, { align: 'right' });
    doc.text(`Date: ${formatDateIN(invoice.invoiceDate)}`, { align: 'right' });
    doc.text(`Due Date: ${formatDateIN(invoice.dueDate)}`, { align: 'right' });

    doc.moveDown(2);
    doc.moveTo(45, doc.y).lineTo(550, doc.y).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.8);

    // Bill To
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#1e293b').text('BILL TO:');
    doc.fontSize(10).font('Helvetica').text(invoice.client?.name || 'Client');
    if (invoice.client?.primaryContactName) doc.text(`Attn: ${invoice.client.primaryContactName}`);
    if (invoice.client?.billingAddress?.line1) {
      doc.text(
        `${invoice.client.billingAddress.line1}, ${invoice.client.billingAddress.city || ''}, ${invoice.client.billingAddress.state || ''} ${invoice.client.billingAddress.pincode || ''}`
      );
    }
    if (invoice.clientGstin || invoice.client?.gstin) {
      doc.text(`Client GSTIN: ${invoice.clientGstin || invoice.client?.gstin}`);
    }
    doc.text(`Place of Supply: ${invoice.placeOfSupply || '-'}`);
    doc.moveDown(1);

    // Table Header
    const tableTop = doc.y;
    doc.rect(45, tableTop, 505, 22).fill('#f1f5f9');
    doc.fillColor('#0f172a').fontSize(8.5).font('Helvetica-Bold');
    doc.text('Description', 52, tableTop + 7, { width: 200 });
    doc.text('HSN/SAC', 255, tableTop + 7, { width: 55 });
    doc.text('Qty', 310, tableTop + 7, { width: 35, align: 'right' });
    doc.text('Rate', 350, tableTop + 7, { width: 65, align: 'right' });
    doc.text('GST%', 420, tableTop + 7, { width: 40, align: 'right' });
    doc.text('Amount', 465, tableTop + 7, { width: 80, align: 'right' });

    let y = tableTop + 28;
    doc.font('Helvetica').fontSize(8.5).fillColor('#334155');
    for (const item of invoice.items) {
      doc.text(item.description, 52, y, { width: 200 });
      doc.text(item.hsnSac || '998314', 255, y, { width: 55 });
      doc.text(String(item.quantity), 310, y, { width: 35, align: 'right' });
      doc.text(item.unitPrice.toFixed(2), 350, y, { width: 65, align: 'right' });
      doc.text(`${item.gstRate}%`, 420, y, { width: 40, align: 'right' });
      doc.text(item.totalAmount.toFixed(2), 465, y, { width: 80, align: 'right' });
      y += 22;
    }

    doc.moveTo(45, y + 4).lineTo(550, y + 4).strokeColor('#cbd5e1').stroke();
    y += 14;

    // Totals
    const summaryX = 350;
    doc.fontSize(9).font('Helvetica').fillColor('#334155');
    doc.text('Taxable Amount:', summaryX, y);
    doc.text(formatINR(invoice.taxableAmount), 450, y, { width: 95, align: 'right' });
    y += 16;

    if (invoice.cgstTotal > 0) {
      doc.text('CGST:', summaryX, y);
      doc.text(formatINR(invoice.cgstTotal), 450, y, { width: 95, align: 'right' });
      y += 16;
      doc.text('SGST:', summaryX, y);
      doc.text(formatINR(invoice.sgstTotal), 450, y, { width: 95, align: 'right' });
      y += 16;
    }
    if (invoice.igstTotal > 0) {
      doc.text('IGST:', summaryX, y);
      doc.text(formatINR(invoice.igstTotal), 450, y, { width: 95, align: 'right' });
      y += 16;
    }

    doc.fontSize(10.5).font('Helvetica-Bold').fillColor('#0f172a');
    doc.text('Grand Total:', summaryX, y);
    doc.text(formatINR(invoice.grandTotal), 450, y, { width: 95, align: 'right' });
    y += 18;

    doc.fontSize(9).font('Helvetica').fillColor('#475569');
    doc.text('Amount Paid:', summaryX, y);
    doc.text(formatINR(invoice.amountPaid), 450, y, { width: 95, align: 'right' });
    y += 16;
    doc.font('Helvetica-Bold').fillColor('#dc2626');
    doc.text('Outstanding:', summaryX, y);
    doc.text(formatINR(invoice.outstandingAmount), 450, y, { width: 95, align: 'right' });

    // Bank & Terms
    doc.y = Math.max(y + 30, doc.y + 20);
    if (company.bankDetails?.accountNumber) {
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#1e293b').text('Bank Details:', 45);
      doc.font('Helvetica').fillColor('#475569');
      doc.text(
        `Bank: ${company.bankDetails.bankName || '-'} | A/C: ${company.bankDetails.accountNumber} | IFSC: ${company.bankDetails.ifscCode || '-'}`
      );
      doc.moveDown(0.5);
    }

    if (invoice.termsAndConditions) {
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#1e293b').text('Terms & Conditions:', 45);
      doc.font('Helvetica').fillColor('#475569').text(invoice.termsAndConditions, { width: 500 });
    }
  });
};

export const generateQuotationPDF = async (
  quotation: IQuotation & { client: IClient },
  company: ICompanySetting
): Promise<Buffer> => {
  return buildPDFBuffer((doc) => {
    doc.fontSize(18).font('Helvetica-Bold').fillColor('#1e293b').text(company.companyName || 'HillsBuzz Private Limited');
    doc.fontSize(9).font('Helvetica').fillColor('#475569');
    doc.text(company.registeredAddress || 'Dehradun, Uttarakhand, India');
    doc.text(`Email: ${company.contactEmail} | Web: ${company.website}`);

    doc.moveUp(2.5);
    doc.fontSize(16).font('Helvetica-Bold').fillColor('#2563eb').text('QUOTATION / PROPOSAL', { align: 'right' });
    doc.fontSize(10).font('Helvetica').fillColor('#1e293b').text(`No: ${quotation.quotationNumber}`, { align: 'right' });
    doc.text(`Valid Until: ${formatDateIN(quotation.validityDate)}`, { align: 'right' });
    doc.text(`Status: ${quotation.status}`, { align: 'right' });

    doc.moveDown(2);
    doc.fontSize(11).font('Helvetica-Bold').text(quotation.title);
    if (quotation.serviceDescription) {
      doc.fontSize(9).font('Helvetica').fillColor('#475569').text(quotation.serviceDescription);
    }
    doc.moveDown(0.8);

    doc.fontSize(10).font('Helvetica-Bold').fillColor('#1e293b').text(`Prepared For: ${quotation.client?.name || '-'}`);
    doc.moveDown(1);

    const tableTop = doc.y;
    doc.rect(45, tableTop, 505, 22).fill('#f1f5f9');
    doc.fillColor('#0f172a').fontSize(8.5).font('Helvetica-Bold');
    doc.text('Service / Item', 52, tableTop + 7, { width: 230 });
    doc.text('Qty', 290, tableTop + 7, { width: 40, align: 'right' });
    doc.text('Rate', 340, tableTop + 7, { width: 70, align: 'right' });
    doc.text('GST%', 420, tableTop + 7, { width: 40, align: 'right' });
    doc.text('Total', 465, tableTop + 7, { width: 80, align: 'right' });

    let y = tableTop + 28;
    doc.font('Helvetica').fontSize(8.5).fillColor('#334155');
    for (const item of quotation.items) {
      doc.text(item.description, 52, y, { width: 230 });
      doc.text(String(item.quantity), 290, y, { width: 40, align: 'right' });
      doc.text(item.unitPrice.toFixed(2), 340, y, { width: 70, align: 'right' });
      doc.text(`${item.gstRate}%`, 420, y, { width: 40, align: 'right' });
      doc.text(item.totalAmount.toFixed(2), 465, y, { width: 80, align: 'right' });
      y += 22;
    }

    y += 14;
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a');
    doc.text(`Taxable: ${formatINR(quotation.taxableAmount)}`, 350, y, { width: 195, align: 'right' });
    y += 16;
    doc.text(`Total Tax: ${formatINR(quotation.totalTax)}`, 350, y, { width: 195, align: 'right' });
    y += 16;
    doc.fontSize(12).fillColor('#2563eb').text(`Grand Total: ${formatINR(quotation.grandTotal)}`, 350, y, {
      width: 195,
      align: 'right',
    });

    if (quotation.termsAndConditions) {
      doc.moveDown(2);
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#1e293b').text('Terms & Conditions:', 45);
      doc.font('Helvetica').fillColor('#475569').text(quotation.termsAndConditions, { width: 500 });
    }
  });
};

export const generateSalarySlipPDF = async (
  payroll: IPayroll & { employee: IEmployee },
  company: ICompanySetting
): Promise<Buffer> => {
  return buildPDFBuffer((doc) => {
    doc.fontSize(16).font('Helvetica-Bold').fillColor('#1e293b').text(company.companyName || 'HillsBuzz Private Limited');
    doc.fontSize(9).font('Helvetica').fillColor('#475569').text(company.registeredAddress || 'Dehradun, Uttarakhand');
    doc.moveDown(1);
    doc.fontSize(13).font('Helvetica-Bold').fillColor('#2563eb').text(`SALARY SLIP — ${String(payroll.month).padStart(2, '0')}/${payroll.year}`);
    doc.moveDown(0.8);

    doc.fontSize(9.5).font('Helvetica').fillColor('#1e293b');
    doc.text(`Employee: ${payroll.employee?.fullName} (${payroll.employee?.employeeId})`);
    doc.text(`Designation: ${payroll.employee?.designation}`);
    doc.text(`Status: ${payroll.status}`);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').text('EARNINGS', 45);
    doc.font('Helvetica');
    doc.text(`Basic Pay: ${formatINR(payroll.basic)}`);
    doc.text(`HRA: ${formatINR(payroll.hra)}`);
    doc.text(`Allowances: ${formatINR(payroll.allowances)}`);
    doc.text(`Bonus: ${formatINR(payroll.bonus)}`);
    doc.font('Helvetica-Bold').text(`Gross Salary: ${formatINR(payroll.grossSalary)}`);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').text('DEDUCTIONS', 45);
    doc.font('Helvetica');
    doc.text(`PF: ${formatINR(payroll.pfDeduction)}`);
    doc.text(`ESI: ${formatINR(payroll.esiDeduction)}`);
    doc.text(`Professional Tax: ${formatINR(payroll.professionalTax)}`);
    doc.text(`TDS: ${formatINR(payroll.tdsDeduction)}`);
    doc.text(`Other Deductions: ${formatINR(payroll.otherDeductions)}`);
    doc.font('Helvetica-Bold').text(`Total Deductions: ${formatINR(payroll.totalDeductions)}`);
    doc.moveDown(1);

    doc.fontSize(12).font('Helvetica-Bold').fillColor('#16a34a').text(`NET SALARY PAYABLE: ${formatINR(payroll.netSalary)}`);
  });
};
