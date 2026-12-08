import type { PaymentStatus, ShipmentStatus } from '@/types/domain';

export interface LineItemCalcInput {
  qty: number;
  unitPrice: number;
}

export interface ProcurementLineInput {
  qty: number;
  unitCost: number;
}

export interface ShipmentConfirmLineInput {
  qtySent: number;
  qtyReceived: number;
  discrepancyNote?: string;
}

export interface ShipmentEvaluationResult {
  status: Extract<ShipmentStatus, 'RECEIVED' | 'DISCREPANCY'>;
  items: Array<{
    qtySent: number;
    qtyReceived: number;
    discrepancyQty: number;
    discrepancyNote: string;
  }>;
  hasDiscrepancy: boolean;
}

function roundQty(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function calculateLineSubtotal(qty: number, unitPrice: number): number {
  if (!Number.isFinite(qty) || qty < 0) {
    throw new Error('Kuantitas tidak valid');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error('Harga satuan tidak valid');
  }
  return Math.round(qty * unitPrice * 100) / 100;
}

export function calculatePosTotal(items: LineItemCalcInput[]): number {
  return items.reduce((sum, item) => sum + calculateLineSubtotal(item.qty, item.unitPrice), 0);
}

export function calculatePosChange(
  totalAmount: number,
  amountPaid: number,
  paymentStatus: Extract<PaymentStatus, 'PAID' | 'UNPAID'> = 'PAID',
): number {
  if (!Number.isFinite(totalAmount) || totalAmount < 0) {
    throw new Error('Total transaksi tidak valid');
  }
  if (!Number.isFinite(amountPaid) || amountPaid < 0) {
    throw new Error('Nominal bayar tidak valid');
  }
  if (paymentStatus === 'UNPAID') {
    return 0;
  }
  if (amountPaid < totalAmount) {
    throw new Error('Uang bayar kurang dari total belanja');
  }
  return Math.round((amountPaid - totalAmount) * 100) / 100;
}

export function calculateProcurementTotal(items: ProcurementLineInput[]): number {
  return items.reduce((sum, item) => sum + calculateLineSubtotal(item.qty, item.unitCost), 0);
}

export function calculateDiscrepancyQty(qtySent: number, qtyReceived: number): number {
  if (!Number.isFinite(qtySent) || qtySent <= 0) {
    throw new Error('Qty kirim harus lebih besar dari 0');
  }
  if (!Number.isFinite(qtyReceived) || qtyReceived < 0) {
    throw new Error('Qty diterima tidak boleh negatif');
  }
  return roundQty(qtySent - qtyReceived);
}

export function evaluateShipmentReceipt(items: ShipmentConfirmLineInput[]): ShipmentEvaluationResult {
  if (items.length === 0) {
    throw new Error('Item pengiriman tidak boleh kosong');
  }

  let hasDiscrepancy = false;
  const evaluated = items.map((item) => {
    const discrepancyQty = calculateDiscrepancyQty(item.qtySent, item.qtyReceived);
    const trimmedNote = (item.discrepancyNote ?? '').trim();

    if (discrepancyQty !== 0) {
      hasDiscrepancy = true;
      if (!trimmedNote) {
        throw new Error('Catatan keterangan selisih wajib diisi jika terdapat selisih bahan');
      }
    }

    return {
      qtySent: item.qtySent,
      qtyReceived: item.qtyReceived,
      discrepancyQty,
      discrepancyNote: trimmedNote,
    };
  });

  return {
    status: hasDiscrepancy ? 'DISCREPANCY' : 'RECEIVED',
    items: evaluated,
    hasDiscrepancy,
  };
}

export function isLowStock(qtyOnHand: number, minStockThreshold: number): boolean {
  return qtyOnHand <= minStockThreshold;
}

export function calculateRecipeRequirement(qtyPerUnit: number, qtyProduced: number): number {
  if (!Number.isFinite(qtyPerUnit) || qtyPerUnit <= 0) {
    throw new Error('Takaran resep harus lebih besar dari 0');
  }
  if (!Number.isFinite(qtyProduced) || qtyProduced <= 0) {
    throw new Error('Jumlah produksi harus lebih besar dari 0');
  }
  return roundQty(qtyPerUnit * qtyProduced);
}

export function derivePaymentStatus(totalAmount: number, paidAmount: number): PaymentStatus {
  if (paidAmount <= 0) return 'UNPAID';
  if (paidAmount >= totalAmount) return 'PAID';
  return 'PARTIAL';
}
