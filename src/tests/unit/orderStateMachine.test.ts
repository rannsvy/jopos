import { describe, expect, it } from 'vitest';
import {
  assertValidBulkOrderTransition,
  canTransitionBulkOrderStatus,
  getNextBulkOrderStatus,
} from '@/lib/orderStateMachine';

describe('bulk order state machine', () => {
  it('allows valid sequential transitions RECEIVED -> PROCESSING -> READY -> COMPLETED', () => {
    expect(getNextBulkOrderStatus('RECEIVED')).toBe('PROCESSING');
    expect(getNextBulkOrderStatus('PROCESSING')).toBe('READY');
    expect(getNextBulkOrderStatus('READY')).toBe('COMPLETED');
    expect(getNextBulkOrderStatus('COMPLETED')).toBeNull();

    expect(canTransitionBulkOrderStatus('RECEIVED', 'PROCESSING', 'UNPAID').allowed).toBe(true);
    expect(canTransitionBulkOrderStatus('PROCESSING', 'READY', 'PARTIAL').allowed).toBe(true);
    expect(canTransitionBulkOrderStatus('READY', 'COMPLETED', 'PAID').allowed).toBe(true);
  });

  it('rejects skipping stages or backward transitions', () => {
    expect(canTransitionBulkOrderStatus('RECEIVED', 'READY', 'PAID').allowed).toBe(false);
    expect(canTransitionBulkOrderStatus('RECEIVED', 'COMPLETED', 'PAID').allowed).toBe(false);
    expect(canTransitionBulkOrderStatus('PROCESSING', 'COMPLETED', 'PAID').allowed).toBe(false);
    expect(canTransitionBulkOrderStatus('READY', 'PROCESSING', 'PAID').allowed).toBe(false);
    expect(canTransitionBulkOrderStatus('COMPLETED', 'READY', 'PAID').allowed).toBe(false);

    expect(() => assertValidBulkOrderTransition('RECEIVED', 'COMPLETED', 'PAID')).toThrow();
  });

  it('rejects transition to COMPLETED when paymentStatus is not PAID', () => {
    const unpaid = canTransitionBulkOrderStatus('READY', 'COMPLETED', 'UNPAID');
    expect(unpaid.allowed).toBe(false);
    expect(unpaid.reason).toMatch(/PAID/i);

    const partial = canTransitionBulkOrderStatus('READY', 'COMPLETED', 'PARTIAL');
    expect(partial.allowed).toBe(false);

    expect(() => assertValidBulkOrderTransition('READY', 'COMPLETED', 'PARTIAL')).toThrow(
      /PAID/i,
    );
  });
});
