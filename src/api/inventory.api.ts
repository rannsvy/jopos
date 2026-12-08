import { getDataAdapter } from './dataAdapter';
import type { CreateProductionPayload, MutationFilterParams } from './types';

export const inventoryApi = {
  getRawStocks: (branchId?: string) => getDataAdapter().getRawStocks(branchId),
  getMenuStocks: (branchId?: string) => getDataAdapter().getMenuStocks(branchId),
  getProductions: (branchId?: string) => getDataAdapter().getProductions(branchId),
  createProduction: (payload: CreateProductionPayload) =>
    getDataAdapter().createProduction(payload),
  getStockMutations: (filters?: MutationFilterParams) =>
    getDataAdapter().getStockMutations(filters),
};
