export interface LineItemInput {
  description: string;
  hsnSac?: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  gstRate?: number;
}

export interface CalculatedLineItem extends LineItemInput {
  discountPercent: number;
  discountAmount: number;
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

export interface TaxCalculationInput {
  items: LineItemInput[];
  taxType: 'INTRA_STATE' | 'INTER_STATE' | 'EXEMPT' | 'ZERO_RATED' | 'NON_GST';
  overallDiscountAmount?: number;
}

export interface TaxCalculationResult {
  items: CalculatedLineItem[];
  subtotal: number;
  totalDiscount: number;
  taxableAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  grandTotal: number;
}

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const calculateGSTTotals = (input: TaxCalculationInput): TaxCalculationResult => {
  let subtotal = 0;
  let itemDiscountTotal = 0;

  const prepared = input.items.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    const discPct = Math.min(100, Math.max(0, Number(item.discountPercent) || 0));
    const gross = round2(qty * price);
    const discountAmount = round2((gross * discPct) / 100);
    const taxableAmount = round2(gross - discountAmount);

    subtotal = round2(subtotal + gross);
    itemDiscountTotal = round2(itemDiscountTotal + discountAmount);

    const effectiveGstRate =
      input.taxType === 'EXEMPT' || input.taxType === 'ZERO_RATED' || input.taxType === 'NON_GST'
        ? 0
        : Math.max(0, Number(item.gstRate ?? 18));

    return {
      ...item,
      quantity: qty,
      unitPrice: price,
      discountPercent: discPct,
      discountAmount,
      taxableAmount,
      gstRate: effectiveGstRate,
    };
  });

  const overallDiscount = Math.max(0, Number(input.overallDiscountAmount) || 0);
  const totalPreOverallTaxable = prepared.reduce((acc, i) => acc + i.taxableAmount, 0);

  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;
  let finalTaxableTotal = 0;

  const calculatedItems: CalculatedLineItem[] = prepared.map((item) => {
    // Pro-rate overall discount across items if applicable
    const proportion = totalPreOverallTaxable > 0 ? item.taxableAmount / totalPreOverallTaxable : 0;
    const allocatedOverallDiscount = round2(overallDiscount * proportion);
    const netTaxable = round2(Math.max(0, item.taxableAmount - allocatedOverallDiscount));
    finalTaxableTotal = round2(finalTaxableTotal + netTaxable);

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (input.taxType === 'INTRA_STATE' && item.gstRate > 0) {
      const halfRate = item.gstRate / 2;
      cgstAmount = round2((netTaxable * halfRate) / 100);
      sgstAmount = round2((netTaxable * halfRate) / 100);
    } else if (input.taxType === 'INTER_STATE' && item.gstRate > 0) {
      igstAmount = round2((netTaxable * item.gstRate) / 100);
    }

    cgstTotal = round2(cgstTotal + cgstAmount);
    sgstTotal = round2(sgstTotal + sgstAmount);
    igstTotal = round2(igstTotal + igstAmount);

    const totalAmount = round2(netTaxable + cgstAmount + sgstAmount + igstAmount);

    return {
      ...item,
      taxableAmount: netTaxable,
      cgstAmount,
      sgstAmount,
      igstAmount,
      totalAmount,
    };
  });

  const totalDiscount = round2(itemDiscountTotal + overallDiscount);
  const totalTax = round2(cgstTotal + sgstTotal + igstTotal);
  const grandTotal = round2(finalTaxableTotal + totalTax);

  return {
    items: calculatedItems,
    subtotal,
    totalDiscount,
    taxableAmount: finalTaxableTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    totalTax,
    grandTotal,
  };
};
