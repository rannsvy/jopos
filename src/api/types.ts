import type {
  BranchType,
  BulkOrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShipmentStatus,
  StockItemType,
  StockMutationType,
  UserRole,
} from '@/types/domain';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string>;

  constructor(
    message: string,
    status = 400,
    code = 'API_ERROR',
    details?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface BranchPayload {
  code: string;
  name: string;
  type: BranchType;
  address: string;
  phone: string;
  isActive?: boolean;
}

export interface UserPayload {
  branchId: string;
  employeeName: string;
  username: string;
  password?: string;
  role: UserRole;
  isActive?: boolean;
}

export interface UnitPayload {
  name: string;
  symbol: string;
  isActive?: boolean;
}

export interface RawMaterialPayload {
  sku: string;
  name: string;
  unitId: string;
  minStockThreshold: number;
  isActive?: boolean;
}

export interface SupplierPayload {
  name: string;
  phone: string;
  address: string;
  notes: string;
  isActive?: boolean;
}

export interface MenuRecipeInput {
  rawMaterialId: string;
  qtyPerUnit: number;
}

export interface MenuPayload {
  sku: string;
  name: string;
  category: string;
  sellingPrice: number;
  isActive?: boolean;
  recipes: MenuRecipeInput[];
}

export interface CustomerPayload {
  name: string;
  phone: string;
  address: string;
  notes: string;
  isActive?: boolean;
}

export interface CreateProcurementPayload {
  invoiceNo?: string;
  supplierId: string;
  purchasedAt?: string;
  notes: string;
  items: Array<{
    rawMaterialId: string;
    qty: number;
    unitCost: number;
  }>;
}

export interface CreateShipmentPayload {
  toBranchId: string;
  notes: string;
  items: Array<{
    rawMaterialId: string;
    qtySent: number;
  }>;
}

export interface ConfirmShipmentPayload {
  items: Array<{
    shipmentItemId: string;
    qtyReceived: number;
    discrepancyNote?: string;
  }>;
}

export interface CreateProductionPayload {
  branchId?: string;
  menuId: string;
  qtyProduced: number;
  notes: string;
  materials: Array<{
    rawMaterialId: string;
    qtyUsed: number;
  }>;
}

export interface CreateBulkOrderPayload {
  branchId?: string;
  customerId: string;
  pickupDate: string;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  notes: string;
  items: Array<{
    menuId: string;
    qty: number;
  }>;
}

export interface UpdateBulkOrderPaymentPayload {
  paidAmount: number;
  paymentMethod?: PaymentMethod;
}

export interface CreatePosSalePayload {
  branchId?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: Extract<PaymentStatus, 'PAID' | 'UNPAID'>;
  amountPaid: number;
  items: Array<{
    menuId: string;
    qty: number;
  }>;
}

export interface ReportFilterParams {
  startDate?: string;
  endDate?: string;
  branchId?: string;
}

export interface MutationFilterParams {
  branchId?: string;
  itemType?: StockItemType;
  mutationType?: StockMutationType;
}

export interface BulkOrderFilterParams {
  status?: BulkOrderStatus | 'ALL';
  branchId?: string;
  customerSearch?: string;
  startDate?: string;
  endDate?: string;
}

export interface ShipmentFilterParams {
  status?: ShipmentStatus | 'ALL';
  toBranchId?: string;
}
