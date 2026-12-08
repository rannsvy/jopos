import type { BulkOrderStatus, PaymentStatus } from '@/types/domain';

export const BULK_ORDER_STATUS_FLOW: readonly BulkOrderStatus[] = [
  'RECEIVED',
  'PROCESSING',
  'READY',
  'COMPLETED',
] as const;

export const BULK_ORDER_STATUS_LABELS: Record<BulkOrderStatus, string> = {
  RECEIVED: 'Diterima',
  PROCESSING: 'Diproses',
  READY: 'Siap Diambil',
  COMPLETED: 'Selesai',
};

const NEXT_STATUS_MAP: Record<BulkOrderStatus, BulkOrderStatus | null> = {
  RECEIVED: 'PROCESSING',
  PROCESSING: 'READY',
  READY: 'COMPLETED',
  COMPLETED: null,
};

export function getNextBulkOrderStatus(current: BulkOrderStatus): BulkOrderStatus | null {
  return NEXT_STATUS_MAP[current];
}

export function canTransitionBulkOrderStatus(
  current: BulkOrderStatus,
  next: BulkOrderStatus,
  paymentStatus: PaymentStatus,
): { allowed: boolean; reason?: string } {
  const expectedNext = NEXT_STATUS_MAP[current];

  if (!expectedNext) {
    return {
      allowed: false,
      reason: 'Pesanan sudah berstatus Selesai dan tidak dapat diubah lagi.',
    };
  }

  if (next !== expectedNext) {
    return {
      allowed: false,
      reason: `Transisi status tidak valid: dari ${current} hanya boleh maju ke ${expectedNext}.`,
    };
  }

  if (next === 'COMPLETED' && paymentStatus !== 'PAID') {
    return {
      allowed: false,
      reason: 'Pesanan harus berstatus LUNAS (PAID) sebelum diselesaikan (COMPLETED).',
    };
  }

  return { allowed: true };
}

export function assertValidBulkOrderTransition(
  current: BulkOrderStatus,
  next: BulkOrderStatus,
  paymentStatus: PaymentStatus,
): void {
  const result = canTransitionBulkOrderStatus(current, next, paymentStatus);
  if (!result.allowed) {
    throw new Error(result.reason ?? 'Transisi status pesanan tidak diizinkan.');
  }
}
