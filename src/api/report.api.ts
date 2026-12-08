import { getDataAdapter } from './dataAdapter';
import type { ReportFilterParams } from './types';

export const reportApi = {
  getDashboardSummary: (branchId?: string) => getDataAdapter().getDashboardSummary(branchId),
  getSalesReport: (filters?: ReportFilterParams) => getDataAdapter().getSalesReport(filters),
  getProcurementReport: (filters?: ReportFilterParams) =>
    getDataAdapter().getProcurementReport(filters),
  getStockReport: (filters?: ReportFilterParams) => getDataAdapter().getStockReport(filters),
  getDiscrepancyReport: (filters?: ReportFilterParams) =>
    getDataAdapter().getDiscrepancyReport(filters),
};
