import { describe, expect, it } from 'vitest';
import {
  calculateDiscrepancyQty,
  calculateLineSubtotal,
  calculatePosChange,
  calculatePosTotal,
  calculateProcurementTotal,
  calculateRecipeRequirement,
  evaluateShipmentReceipt,
  isLowStock,
} from '@/lib/calculations';

describe('calculations pure functions', () => {
  it('calculates POS item subtotals and grand total accurately', () => {
    expect(calculateLineSubtotal(3, 18000)).toBe(54000);
    expect(
      calculatePosTotal([
        { qty: 2, unitPrice: 22000 },
        { qty: 5, unitPrice: 8000 },
        { qty: 1, unitPrice: 15000 },
      ]),
    ).toBe(99000);
  });

  it('calculates POS change when PAID and throws when amountPaid < totalAmount', () => {
    expect(calculatePosChange(54000, 100000, 'PAID')).toBe(46000);
    expect(calculatePosChange(54000, 54000, 'PAID')).toBe(0);
    expect(calculatePosChange(54000, 0, 'UNPAID')).toBe(0);
    expect(() => calculatePosChange(54000, 50000, 'PAID')).toThrow(
      /kurang dari total belanja/i,
    );
  });

  it('calculates procurement total cost across multi-item lines', () => {
    expect(
      calculateProcurementTotal([
        { qty: 25, unitCost: 95000 },
        { qty: 50, unitCost: 14000 },
      ]),
    ).toBe(3075000);
  });

  it('calculates shipment discrepancy accurately (exact, shortage/positive, surplus/negative)', () => {
    expect(calculateDiscrepancyQty(20, 20)).toBe(0);
    expect(calculateDiscrepancyQty(20, 18)).toBe(2);
    expect(calculateDiscrepancyQty(20, 21.5)).toBe(-1.5);
  });

  it('evaluates shipment receipt status and enforces discrepancyNote when discrepancy != 0', () => {
    const exact = evaluateShipmentReceipt([
      { qtySent: 20, qtyReceived: 20 },
      { qtySent: 10, qtyReceived: 10 },
    ]);
    expect(exact.status).toBe('RECEIVED');
    expect(exact.hasDiscrepancy).toBe(false);

    expect(() =>
      evaluateShipmentReceipt([{ qtySent: 20, qtyReceived: 18, discrepancyNote: '   ' }]),
    ).toThrow(/wajib diisi/i);

    const shortage = evaluateShipmentReceipt([
      { qtySent: 20, qtyReceived: 18, discrepancyNote: '2 kg rusak saat pengiriman' },
    ]);
    expect(shortage.status).toBe('DISCREPANCY');
    expect(shortage.items[0].discrepancyQty).toBe(2);
  });

  it('evaluates low-stock flag accurately (qtyOnHand <= minStockThreshold)', () => {
    expect(isLowStock(5, 5)).toBe(true);
    expect(isLowStock(3, 5)).toBe(true);
    expect(isLowStock(0, 5)).toBe(true);
    expect(isLowStock(5.1, 5)).toBe(false);
  });

  it('calculates recipe raw material requirement from production qty', () => {
    expect(calculateRecipeRequirement(0.15, 40)).toBe(6);
  });
});
