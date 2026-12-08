export type UserRole = 'OWNER' | 'ADMIN' | 'CASHIER';

export type BranchType = 'CENTRAL' | 'BRANCH';

export type ShipmentStatus = 'IN_TRANSIT' | 'RECEIVED' | 'DISCREPANCY';

export type StockMutationType =
  | 'PROCUREMENT_IN'
  | 'SHIPMENT_OUT'
  | 'SHIPMENT_IN'
  | 'PRODUCTION_OUT'
  | 'PRODUCTION_IN'
  | 'SALE_OUT'
  | 'BULK_ORDER_OUT'
  | 'ADJUSTMENT';

export type BulkOrderStatus = 'RECEIVED' | 'PROCESSING' | 'READY' | 'COMPLETED';

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'QRIS_MANUAL';

export type PaymentStatus = 'PAID' | 'UNPAID' | 'PARTIAL';

export type StockItemType = 'RAW' | 'MENU';

export interface Branch {
  id: string;
  code: string;
  name: string;
  type: BranchType;
  address: string;
  phone: string;
  isActive: boolean;
}

export interface User {
  id: string;
  branchId: string;
  employeeName: string;
  username: string;
  role: UserRole;
  isActive: boolean;
}

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  isActive: boolean;
}

export interface RawMaterial {
  id: string;
  sku: string;
  name: string;
  unitId: string;
  minStockThreshold: number;
  isActive: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  isActive: boolean;
}

export interface MenuRecipe {
  id: string;
  menuId: string;
  rawMaterialId: string;
  qtyPerUnit: number;
}

export interface Menu {
  id: string;
  sku: string;
  name: string;
  category: string;
  sellingPrice: number;
  isActive: boolean;
  recipes: MenuRecipe[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  isActive: boolean;
}

export interface BranchRawStock {
  id: string;
  branchId: string;
  rawMaterialId: string;
  qtyOnHand: number;
  updatedAt: string;
}

export interface BranchMenuStock {
  id: string;
  branchId: string;
  menuId: string;
  qtyOnHand: number;
  updatedAt: string;
}

export interface ProcurementItem {
  id: string;
  procurementId: string;
  rawMaterialId: string;
  qty: number;
  unitCost: number;
  subtotal: number;
}

export interface Procurement {
  id: string;
  invoiceNo: string;
  supplierId: string;
  centralBranchId: string;
  createdBy: string;
  purchasedAt: string;
  totalCost: number;
  notes: string;
  items: ProcurementItem[];
}

export interface ShipmentItem {
  id: string;
  shipmentId: string;
  rawMaterialId: string;
  qtySent: number;
  qtyReceived: number | null;
  discrepancyQty: number | null;
  discrepancyNote: string;
}

export interface Shipment {
  id: string;
  shipmentNo: string;
  fromBranchId: string;
  toBranchId: string;
  sentBy: string;
  receivedBy: string | null;
  status: ShipmentStatus;
  sentAt: string;
  receivedAt: string | null;
  notes: string;
  items: ShipmentItem[];
}

export interface ProductionMaterial {
  id: string;
  productionId: string;
  rawMaterialId: string;
  qtyUsed: number;
}

export interface Production {
  id: string;
  productionNo: string;
  branchId: string;
  menuId: string;
  qtyProduced: number;
  producedBy: string;
  producedAt: string;
  notes: string;
  materials: ProductionMaterial[];
}

export interface BulkOrderItem {
  id: string;
  bulkOrderId: string;
  menuId: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface BulkOrder {
  id: string;
  orderNo: string;
  branchId: string;
  customerId: string;
  pickupDate: string;
  status: BulkOrderStatus;
  totalAmount: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  createdBy: string;
  createdAt: string;
  notes: string;
  items: BulkOrderItem[];
}

export interface SalesItem {
  id: string;
  saleId: string;
  menuId: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface SalesTransaction {
  id: string;
  receiptNo: string;
  branchId: string;
  cashierId: string;
  totalAmount: number;
  amountPaid: number;
  changeAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  soldAt: string;
  items: SalesItem[];
}

export interface StockMutation {
  id: string;
  branchId: string;
  itemType: StockItemType;
  itemId: string;
  mutationType: StockMutationType;
  qtyDelta: number;
  balanceAfter: number;
  refType: string;
  refId: string;
  createdBy: string;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: User;
  branch: Branch;
  expiresAt: string;
}

export interface LowStockAlertItem {
  branchId: string;
  branchName: string;
  rawMaterialId: string;
  sku: string;
  materialName: string;
  unitSymbol: string;
  qtyOnHand: number;
  minStockThreshold: number;
}

export interface DashboardSummary {
  todaySalesTotal: number;
  monthSalesTotal: number;
  activeBulkOrdersCount: number;
  lowStockCount: number;
  discrepancyCount: number;
  salesTrendByBranch: Array<{
    date: string;
    branchName: string;
    branchId: string;
    total: number;
  }>;
  lowStockAlerts: LowStockAlertItem[];
}

export interface SalesReportData {
  totalRevenue: number;
  retailRevenue: number;
  bulkOrderRevenue: number;
  totalTransactions: number;
  paymentBreakdown: Record<PaymentMethod, { count: number; total: number }>;
  rows: Array<{
    id: string;
    refNo: string;
    source: 'RETAIL' | 'BULK_ORDER';
    branchId: string;
    branchName: string;
    date: string;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    totalAmount: number;
  }>;
}

export interface ProcurementReportData {
  totalCost: number;
  totalProcurements: number;
  bySupplier: Array<{
    supplierId: string;
    supplierName: string;
    procurementCount: number;
    totalCost: number;
  }>;
  byMaterial: Array<{
    rawMaterialId: string;
    materialName: string;
    unitSymbol: string;
    totalQty: number;
    totalCost: number;
  }>;
  rows: Array<{
    id: string;
    invoiceNo: string;
    purchasedAt: string;
    supplierName: string;
    itemCount: number;
    totalCost: number;
    notes: string;
  }>;
}

export interface StockReportData {
  rawStocks: Array<{
    branchId: string;
    branchName: string;
    rawMaterialId: string;
    sku: string;
    materialName: string;
    unitSymbol: string;
    qtyOnHand: number;
    minStockThreshold: number;
    isLowStock: boolean;
  }>;
  menuStocks: Array<{
    branchId: string;
    branchName: string;
    menuId: string;
    sku: string;
    menuName: string;
    category: string;
    qtyOnHand: number;
    sellingPrice: number;
  }>;
}

export interface DiscrepancyReportRow {
  shipmentId: string;
  shipmentNo: string;
  sentAt: string;
  receivedAt: string | null;
  toBranchId: string;
  toBranchName: string;
  rawMaterialId: string;
  materialName: string;
  unitSymbol: string;
  qtySent: number;
  qtyReceived: number;
  discrepancyQty: number;
  discrepancyNote: string;
  sentByName: string;
  receivedByName: string;
}

export interface DiscrepancyReportData {
  totalDiscrepancyShipments: number;
  totalDiscrepancyItems: number;
  branchAccuracy: Array<{
    branchId: string;
    branchName: string;
    totalConfirmedShipments: number;
    exactMatchShipments: number;
    discrepancyShipments: number;
    accuracyPercent: number;
  }>;
  rows: DiscrepancyReportRow[];
}
