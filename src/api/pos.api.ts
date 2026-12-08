import { getDataAdapter } from './dataAdapter';
import type { CreatePosSalePayload } from './types';

export const posApi = {
  getSales: (branchId?: string) => getDataAdapter().getSales(branchId),
  createSale: (payload: CreatePosSalePayload) => getDataAdapter().createSale(payload),
};
