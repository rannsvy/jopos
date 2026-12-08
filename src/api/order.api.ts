import type { BulkOrderStatus } from '@/types/domain';
import { getDataAdapter } from './dataAdapter';
import type {
  BulkOrderFilterParams,
  CreateBulkOrderPayload,
  UpdateBulkOrderPaymentPayload,
} from './types';

export const orderApi = {
  getBulkOrders: (filters?: BulkOrderFilterParams) => getDataAdapter().getBulkOrders(filters),
  getBulkOrderById: (id: string) => getDataAdapter().getBulkOrderById(id),
  createBulkOrder: (payload: CreateBulkOrderPayload) => getDataAdapter().createBulkOrder(payload),
  updateBulkOrderPayment: (id: string, payload: UpdateBulkOrderPaymentPayload) =>
    getDataAdapter().updateBulkOrderPayment(id, payload),
  advanceBulkOrderStatus: (id: string, nextStatus: BulkOrderStatus) =>
    getDataAdapter().advanceBulkOrderStatus(id, nextStatus),
};
