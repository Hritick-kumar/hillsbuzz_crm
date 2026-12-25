import { describe, it, expect } from 'vitest';
import { calculateGSTTotals } from '../src/utils/gstCalculator';

describe('GST & Financial Calculator', () => {
  it('calculates intra-state 18% GST as 9% CGST + 9% SGST', () => {
    const res = calculateGSTTotals({
      taxType: 'INTRA_STATE',
      items: [{ description: 'Web App', quantity: 1, unitPrice: 100000, gstRate: 18 }],
    });
    expect(res.taxableAmount).toBe(100000);
    expect(res.cgstTotal).toBe(9000);
    expect(res.sgstTotal).toBe(9000);
    expect(res.igstTotal).toBe(0);
    expect(res.totalTax).toBe(18000);
    expect(res.grandTotal).toBe(118000);
  });

  it('calculates inter-state 18% GST as IGST', () => {
    const res = calculateGSTTotals({
      taxType: 'INTER_STATE',
      items: [{ description: 'API Dev', quantity: 2, unitPrice: 25000, gstRate: 18 }],
    });
    expect(res.taxableAmount).toBe(50000);
    expect(res.cgstTotal).toBe(0);
    expect(res.sgstTotal).toBe(0);
    expect(res.igstTotal).toBe(9000);
    expect(res.grandTotal).toBe(59000);
  });

  it('supports configurable GST rates (e.g. 5%, 12%) and item discounts', () => {
    const res = calculateGSTTotals({
      taxType: 'INTRA_STATE',
      items: [{ description: 'Consulting', quantity: 1, unitPrice: 10000, discountPercent: 10, gstRate: 12 }],
    });
    expect(res.totalDiscount).toBe(1000);
    expect(res.taxableAmount).toBe(9000);
    expect(res.cgstTotal).toBe(540);
    expect(res.sgstTotal).toBe(540);
    expect(res.grandTotal).toBe(10080);
  });

  it('applies 0 tax for ZERO_RATED, EXEMPT, and NON_GST transactions', () => {
    for (const taxType of ['ZERO_RATED', 'EXEMPT', 'NON_GST'] as const) {
      const res = calculateGSTTotals({
        taxType,
        items: [{ description: 'Export SaaS', quantity: 1, unitPrice: 50000, gstRate: 18 }],
      });
      expect(res.totalTax).toBe(0);
      expect(res.grandTotal).toBe(50000);
    }
  });
});
