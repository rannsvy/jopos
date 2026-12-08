import {
  calculateLineSubtotal,
  calculatePosChange,
  calculatePosTotal,
  calculateProcurementTotal,
  derivePaymentStatus,
  evaluateShipmentReceipt,
  isLowStock,
} from '@/lib/calculations';
import { getTodayWIBDateInput, toWIBISOString } from '@/lib/formatters';
import { assertValidBulkOrderTransition } from '@/lib/orderStateMachine';
import {
  canAccess,
  canAccessBranch,
  canConfirmShipment,
  type Action,
  type Resource,
} from '@/lib/permissions';
import type {
  AuthSession,
  Branch,
  BranchMenuStock,
  BranchRawStock,
  BulkOrder,
  BulkOrderStatus,
  Customer,
  DashboardSummary,
  DiscrepancyReportData,
  DiscrepancyReportRow,
  LowStockAlertItem,
  Menu,
  PaymentMethod,
  Procurement,
  ProcurementReportData,
  Production,
  RawMaterial,
  SalesReportData,
  SalesTransaction,
  Shipment,
  StockMutation,
  StockReportData,
  Supplier,
  Unit,
  User,
} from '@/types/domain';
import { apiRequest, getApiAuthToken, setApiAuthToken } from './client';
import { API_ENDPOINTS } from './endpoints';
import { createInitialMockDatabase, type MockDatabaseState } from './mockSeed';
import {
  ApiError,
  type BranchPayload,
  type BulkOrderFilterParams,
  type ConfirmShipmentPayload,
  type CreateBulkOrderPayload,
  type CreatePosSalePayload,
  type CreateProcurementPayload,
  type CreateProductionPayload,
  type CreateShipmentPayload,
  type CustomerPayload,
  type LoginPayload,
  type MenuPayload,
  type MutationFilterParams,
  type RawMaterialPayload,
  type ReportFilterParams,
  type ShipmentFilterParams,
  type SupplierPayload,
  type UnitPayload,
  type UpdateBulkOrderPaymentPayload,
  type UserPayload,
} from './types';

export interface DataAdapter {
  // Auth
  login(payload: LoginPayload): Promise<AuthSession>;
  logout(): Promise<void>;
  getSession(): Promise<AuthSession | null>;

  // Master Data
  getBranches(): Promise<Branch[]>;
  createBranch(payload: BranchPayload): Promise<Branch>;
  updateBranch(id: string, payload: Partial<BranchPayload>): Promise<Branch>;
  deactivateBranch(id: string): Promise<Branch>;

  getUsers(): Promise<User[]>;
  createUser(payload: UserPayload): Promise<User>;
  updateUser(id: string, payload: Partial<UserPayload>): Promise<User>;
  deactivateUser(id: string): Promise<User>;

  getUnits(): Promise<Unit[]>;
  createUnit(payload: UnitPayload): Promise<Unit>;
  updateUnit(id: string, payload: Partial<UnitPayload>): Promise<Unit>;
  deactivateUnit(id: string): Promise<Unit>;

  getRawMaterials(): Promise<RawMaterial[]>;
  createRawMaterial(payload: RawMaterialPayload): Promise<RawMaterial>;
  updateRawMaterial(id: string, payload: Partial<RawMaterialPayload>): Promise<RawMaterial>;
  deactivateRawMaterial(id: string): Promise<RawMaterial>;

  getSuppliers(): Promise<Supplier[]>;
  createSupplier(payload: SupplierPayload): Promise<Supplier>;
  updateSupplier(id: string, payload: Partial<SupplierPayload>): Promise<Supplier>;
  deactivateSupplier(id: string): Promise<Supplier>;

  getMenus(): Promise<Menu[]>;
  createMenu(payload: MenuPayload): Promise<Menu>;
  updateMenu(id: string, payload: Partial<MenuPayload>): Promise<Menu>;
  deactivateMenu(id: string): Promise<Menu>;

  getCustomers(): Promise<Customer[]>;
  createCustomer(payload: CustomerPayload): Promise<Customer>;
  updateCustomer(id: string, payload: Partial<CustomerPayload>): Promise<Customer>;
  deactivateCustomer(id: string): Promise<Customer>;

  // Procurement & Shipments
  getProcurements(): Promise<Procurement[]>;
  createProcurement(payload: CreateProcurementPayload): Promise<Procurement>;
  getShipments(filters?: ShipmentFilterParams): Promise<Shipment[]>;
  createShipment(payload: CreateShipmentPayload): Promise<Shipment>;
  confirmShipment(shipmentId: string, payload: ConfirmShipmentPayload): Promise<Shipment>;

  // Inventory & Production
  getRawStocks(branchId?: string): Promise<BranchRawStock[]>;
  getMenuStocks(branchId?: string): Promise<BranchMenuStock[]>;
  getProductions(branchId?: string): Promise<Production[]>;
  createProduction(payload: CreateProductionPayload): Promise<Production>;
  getStockMutations(filters?: MutationFilterParams): Promise<StockMutation[]>;

  // Bulk Orders
  getBulkOrders(filters?: BulkOrderFilterParams): Promise<BulkOrder[]>;
  getBulkOrderById(id: string): Promise<BulkOrder>;
  createBulkOrder(payload: CreateBulkOrderPayload): Promise<BulkOrder>;
  updateBulkOrderPayment(id: string, payload: UpdateBulkOrderPaymentPayload): Promise<BulkOrder>;
  advanceBulkOrderStatus(id: string, nextStatus: BulkOrderStatus): Promise<BulkOrder>;

  // POS
  getSales(branchId?: string): Promise<SalesTransaction[]>;
  createSale(payload: CreatePosSalePayload): Promise<SalesTransaction>;

  // Reports
  getDashboardSummary(branchId?: string): Promise<DashboardSummary>;
  getSalesReport(filters?: ReportFilterParams): Promise<SalesReportData>;
  getProcurementReport(filters?: ReportFilterParams): Promise<ProcurementReportData>;
  getStockReport(filters?: ReportFilterParams): Promise<StockReportData>;
  getDiscrepancyReport(filters?: ReportFilterParams): Promise<DiscrepancyReportData>;
}

function roundQty(val: number): number {
  return Math.round(val * 10000) / 10000;
}

function isDateWithinRange(isoOrDate: string, startDate?: string, endDate?: string): boolean {
  const datePart = isoOrDate.slice(0, 10);
  if (startDate && datePart < startDate) return false;
  if (endDate && datePart > endDate) return false;
  return true;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

class MockDataAdapter implements DataAdapter {
  private db: MockDatabaseState;
  private sessions = new Map<string, AuthSession>();
  private idCounter = 1000;

  constructor() {
    this.db = createInitialMockDatabase();
  }

  public reset(): void {
    this.db = createInitialMockDatabase();
    this.sessions.clear();
    this.idCounter = 1000;
    setApiAuthToken(null);
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${this.idCounter}`;
  }

  private requireAuth(): AuthSession {
    const token = getApiAuthToken();
    if (!token) {
      throw new ApiError('Sesi tidak ditemukan. Silakan login kembali.', 401, 'UNAUTHENTICATED');
    }
    const session = this.sessions.get(token);
    if (!session) {
      throw new ApiError('Sesi telah berakhir. Silakan login kembali.', 401, 'SESSION_EXPIRED');
    }
    return session;
  }

  private requirePermission(resource: Resource, action: Action): AuthSession {
    const session = this.requireAuth();
    if (!canAccess(session.user.role, resource, action)) {
      throw new ApiError('Anda tidak memiliki hak akses untuk tindakan ini.', 403, 'FORBIDDEN');
    }
    return session;
  }

  private enforceBranchScope(session: AuthSession, requestedBranchId?: string): string | undefined {
    if (session.user.role === 'CASHIER') {
      if (requestedBranchId && requestedBranchId !== session.user.branchId) {
        throw new ApiError(
          'Kasir hanya dapat mengakses data cabang tempat ia ditugaskan.',
          403,
          'BRANCH_ISOLATION_VIOLATION',
        );
      }
      return session.user.branchId;
    }
    return requestedBranchId || undefined;
  }

  private getCentralBranch(): Branch {
    const central = this.db.branches.find((b) => b.type === 'CENTRAL' && b.isActive);
    if (!central) {
      throw new ApiError('Cabang Pusat (CENTRAL) tidak ditemukan.', 500, 'CENTRAL_MISSING');
    }
    return central;
  }

  private getOrCreateRawStock(branchId: string, rawMaterialId: string): BranchRawStock {
    let stock = this.db.branchRawStocks.find(
      (s) => s.branchId === branchId && s.rawMaterialId === rawMaterialId,
    );
    if (!stock) {
      stock = {
        id: this.nextId('brs'),
        branchId,
        rawMaterialId,
        qtyOnHand: 0,
        updatedAt: toWIBISOString(),
      };
      this.db.branchRawStocks.push(stock);
    }
    return stock;
  }

  private getOrCreateMenuStock(branchId: string, menuId: string): BranchMenuStock {
    let stock = this.db.branchMenuStocks.find(
      (s) => s.branchId === branchId && s.menuId === menuId,
    );
    if (!stock) {
      stock = {
        id: this.nextId('bms'),
        branchId,
        menuId,
        qtyOnHand: 0,
        updatedAt: toWIBISOString(),
      };
      this.db.branchMenuStocks.push(stock);
    }
    return stock;
  }

  private recordMutation(entry: Omit<StockMutation, 'id' | 'createdAt'>): void {
    this.db.stockMutations.unshift({
      ...entry,
      id: this.nextId('mut'),
      createdAt: toWIBISOString(),
    });
  }

  // ==================== AUTH ====================
  async login(payload: LoginPayload): Promise<AuthSession> {
    const username = payload.username.trim();
    const password = payload.password;

    if (!username || !password) {
      throw new ApiError('Username atau kata sandi salah', 401, 'INVALID_CREDENTIALS');
    }

    const user = this.db.users.find((u) => u.username === username);
    const expectedPassword = this.db.userPasswords[username];

    if (!user || !expectedPassword || expectedPassword !== password) {
      throw new ApiError('Username atau kata sandi salah', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new ApiError('Akun pegawai berstatus non-aktif.', 403, 'USER_INACTIVE');
    }

    const branch = this.db.branches.find((b) => b.id === user.branchId);
    if (!branch) {
      throw new ApiError('Cabang pegawai tidak valid.', 500, 'BRANCH_NOT_FOUND');
    }

    const token = `jopos-mock-${user.id}-${Date.now()}-${this.idCounter++}`;
    const expiresAt = toWIBISOString(new Date(Date.now() + 12 * 60 * 60 * 1000));
    const session: AuthSession = {
      token,
      user: clone(user),
      branch: clone(branch),
      expiresAt,
    };

    this.sessions.set(token, session);
    setApiAuthToken(token);
    return clone(session);
  }

  async logout(): Promise<void> {
    const token = getApiAuthToken();
    if (token) {
      this.sessions.delete(token);
    }
    setApiAuthToken(null);
  }

  async getSession(): Promise<AuthSession | null> {
    const token = getApiAuthToken();
    if (!token) return null;
    const session = this.sessions.get(token);
    return session ? clone(session) : null;
  }

  // ==================== MASTER DATA ====================
  async getBranches(): Promise<Branch[]> {
    this.requireAuth();
    return clone(this.db.branches);
  }

  async createBranch(payload: BranchPayload): Promise<Branch> {
    this.requirePermission('master_branches', 'create');
    const code = payload.code.trim().toUpperCase();
    if (this.db.branches.some((b) => b.code.toUpperCase() === code)) {
      throw new ApiError(`Kode cabang "${code}" sudah terdaftar.`, 409, 'DUPLICATE_CODE');
    }
    const created: Branch = {
      id: this.nextId('br'),
      code,
      name: payload.name.trim(),
      type: payload.type,
      address: payload.address.trim(),
      phone: payload.phone.trim(),
      isActive: payload.isActive ?? true,
    };
    this.db.branches.push(created);
    return clone(created);
  }

  async updateBranch(id: string, payload: Partial<BranchPayload>): Promise<Branch> {
    this.requirePermission('master_branches', 'update');
    const idx = this.db.branches.findIndex((b) => b.id === id);
    if (idx === -1) throw new ApiError('Cabang tidak ditemukan.', 404, 'NOT_FOUND');
    if (payload.code) {
      const code = payload.code.trim().toUpperCase();
      if (this.db.branches.some((b) => b.id !== id && b.code.toUpperCase() === code)) {
        throw new ApiError(`Kode cabang "${code}" sudah terdaftar.`, 409, 'DUPLICATE_CODE');
      }
      payload.code = code;
    }
    this.db.branches[idx] = { ...this.db.branches[idx], ...payload };
    return clone(this.db.branches[idx]);
  }

  async deactivateBranch(id: string): Promise<Branch> {
    this.requirePermission('master_branches', 'delete');
    const target = this.db.branches.find((b) => b.id === id);
    if (!target) throw new ApiError('Cabang tidak ditemukan.', 404, 'NOT_FOUND');
    if (target.type === 'CENTRAL') {
      const otherCentral = this.db.branches.some(
        (b) => b.id !== id && b.type === 'CENTRAL' && b.isActive,
      );
      if (!otherCentral) {
        throw new ApiError('Minimal harus ada 1 cabang bertipe CENTRAL aktif.', 400, 'CENTRAL_REQUIRED');
      }
    }
    target.isActive = false;
    return clone(target);
  }

  async getUsers(): Promise<User[]> {
    this.requireAuth();
    return clone(this.db.users);
  }

  async createUser(payload: UserPayload): Promise<User> {
    this.requirePermission('master_users', 'create');
    const username = payload.username.trim();
    if (this.db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      throw new ApiError(`Username "${username}" sudah digunakan.`, 409, 'DUPLICATE_USERNAME');
    }
    if (!payload.password || payload.password.length < 8) {
      throw new ApiError('Kata sandi minimal 8 karakter.', 400, 'WEAK_PASSWORD');
    }
    const branch = this.db.branches.find((b) => b.id === payload.branchId);
    if (!branch) throw new ApiError('Cabang penugasan tidak valid.', 400, 'INVALID_BRANCH');
    if (payload.role === 'ADMIN' && branch.type !== 'CENTRAL') {
      throw new ApiError('Admin Pusat wajib ditugaskan pada cabang CENTRAL.', 400, 'ADMIN_CENTRAL_ONLY');
    }
    const created: User = {
      id: this.nextId('usr'),
      branchId: payload.branchId,
      employeeName: payload.employeeName.trim(),
      username,
      role: payload.role,
      isActive: payload.isActive ?? true,
    };
    this.db.users.push(created);
    this.db.userPasswords[username] = payload.password;
    return clone(created);
  }

  async updateUser(id: string, payload: Partial<UserPayload>): Promise<User> {
    this.requirePermission('master_users', 'update');
    const idx = this.db.users.findIndex((u) => u.id === id);
    if (idx === -1) throw new ApiError('Pegawai tidak ditemukan.', 404, 'NOT_FOUND');

    const current = this.db.users[idx];
    const nextRole = payload.role ?? current.role;
    const nextBranchId = payload.branchId ?? current.branchId;
    const branch = this.db.branches.find((b) => b.id === nextBranchId);
    if (!branch) throw new ApiError('Cabang tidak valid.', 400, 'INVALID_BRANCH');
    if (nextRole === 'ADMIN' && branch.type !== 'CENTRAL') {
      throw new ApiError('Admin Pusat wajib ditugaskan pada cabang CENTRAL.', 400, 'ADMIN_CENTRAL_ONLY');
    }

    if (payload.username && payload.username !== current.username) {
      if (this.db.users.some((u) => u.id !== id && u.username === payload.username)) {
        throw new ApiError(`Username "${payload.username}" sudah digunakan.`, 409, 'DUPLICATE_USERNAME');
      }
      this.db.userPasswords[payload.username] =
        payload.password && payload.password.length >= 8
          ? payload.password
          : this.db.userPasswords[current.username];
      delete this.db.userPasswords[current.username];
    } else if (payload.password) {
      if (payload.password.length < 8) {
        throw new ApiError('Kata sandi minimal 8 karakter.', 400, 'WEAK_PASSWORD');
      }
      this.db.userPasswords[current.username] = payload.password;
    }

    this.db.users[idx] = {
      ...current,
      branchId: nextBranchId,
      employeeName: payload.employeeName?.trim() ?? current.employeeName,
      username: payload.username?.trim() ?? current.username,
      role: nextRole,
      isActive: payload.isActive ?? current.isActive,
    };
    return clone(this.db.users[idx]);
  }

  async deactivateUser(id: string): Promise<User> {
    this.requirePermission('master_users', 'delete');
    const user = this.db.users.find((u) => u.id === id);
    if (!user) throw new ApiError('Pegawai tidak ditemukan.', 404, 'NOT_FOUND');
    user.isActive = false;
    return clone(user);
  }

  async getUnits(): Promise<Unit[]> {
    this.requireAuth();
    return clone(this.db.units);
  }

  async createUnit(payload: UnitPayload): Promise<Unit> {
    this.requirePermission('master_units', 'create');
    if (
      this.db.units.some(
        (u) => u.symbol.toLowerCase() === payload.symbol.trim().toLowerCase(),
      )
    ) {
      throw new ApiError(`Simbol satuan "${payload.symbol}" sudah ada.`, 409, 'DUPLICATE_UNIT');
    }
    const created: Unit = {
      id: this.nextId('unit'),
      name: payload.name.trim(),
      symbol: payload.symbol.trim(),
      isActive: payload.isActive ?? true,
    };
    this.db.units.push(created);
    return clone(created);
  }

  async updateUnit(id: string, payload: Partial<UnitPayload>): Promise<Unit> {
    this.requirePermission('master_units', 'update');
    const idx = this.db.units.findIndex((u) => u.id === id);
    if (idx === -1) throw new ApiError('Satuan tidak ditemukan.', 404, 'NOT_FOUND');
    this.db.units[idx] = { ...this.db.units[idx], ...payload };
    return clone(this.db.units[idx]);
  }

  async deactivateUnit(id: string): Promise<Unit> {
    this.requirePermission('master_units', 'delete');
    const unit = this.db.units.find((u) => u.id === id);
    if (!unit) throw new ApiError('Satuan tidak ditemukan.', 404, 'NOT_FOUND');
    unit.isActive = false;
    return clone(unit);
  }

  async getRawMaterials(): Promise<RawMaterial[]> {
    this.requireAuth();
    return clone(this.db.rawMaterials);
  }

  async createRawMaterial(payload: RawMaterialPayload): Promise<RawMaterial> {
    this.requirePermission('master_raw_materials', 'create');
    const sku = payload.sku.trim().toUpperCase();
    if (this.db.rawMaterials.some((m) => m.sku.toUpperCase() === sku)) {
      throw new ApiError(`SKU bahan "${sku}" sudah terdaftar.`, 409, 'DUPLICATE_SKU');
    }
    const created: RawMaterial = {
      id: this.nextId('rm'),
      sku,
      name: payload.name.trim(),
      unitId: payload.unitId,
      minStockThreshold: payload.minStockThreshold,
      isActive: payload.isActive ?? true,
    };
    this.db.rawMaterials.push(created);
    return clone(created);
  }

  async updateRawMaterial(id: string, payload: Partial<RawMaterialPayload>): Promise<RawMaterial> {
    this.requirePermission('master_raw_materials', 'update');
    const idx = this.db.rawMaterials.findIndex((m) => m.id === id);
    if (idx === -1) throw new ApiError('Bahan baku tidak ditemukan.', 404, 'NOT_FOUND');
    if (payload.sku) {
      const sku = payload.sku.trim().toUpperCase();
      if (this.db.rawMaterials.some((m) => m.id !== id && m.sku.toUpperCase() === sku)) {
        throw new ApiError(`SKU bahan "${sku}" sudah terdaftar.`, 409, 'DUPLICATE_SKU');
      }
      payload.sku = sku;
    }
    this.db.rawMaterials[idx] = { ...this.db.rawMaterials[idx], ...payload };
    return clone(this.db.rawMaterials[idx]);
  }

  async deactivateRawMaterial(id: string): Promise<RawMaterial> {
    this.requirePermission('master_raw_materials', 'delete');
    const material = this.db.rawMaterials.find((m) => m.id === id);
    if (!material) throw new ApiError('Bahan baku tidak ditemukan.', 404, 'NOT_FOUND');
    material.isActive = false;
    return clone(material);
  }

  async getSuppliers(): Promise<Supplier[]> {
    this.requireAuth();
    return clone(this.db.suppliers);
  }

  async createSupplier(payload: SupplierPayload): Promise<Supplier> {
    this.requirePermission('master_suppliers', 'create');
    const created: Supplier = {
      id: this.nextId('sup'),
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      address: payload.address.trim(),
      notes: payload.notes.trim(),
      isActive: payload.isActive ?? true,
    };
    this.db.suppliers.push(created);
    return clone(created);
  }

  async updateSupplier(id: string, payload: Partial<SupplierPayload>): Promise<Supplier> {
    this.requirePermission('master_suppliers', 'update');
    const idx = this.db.suppliers.findIndex((s) => s.id === id);
    if (idx === -1) throw new ApiError('Pemasok tidak ditemukan.', 404, 'NOT_FOUND');
    this.db.suppliers[idx] = { ...this.db.suppliers[idx], ...payload };
    return clone(this.db.suppliers[idx]);
  }

  async deactivateSupplier(id: string): Promise<Supplier> {
    this.requirePermission('master_suppliers', 'delete');
    const supplier = this.db.suppliers.find((s) => s.id === id);
    if (!supplier) throw new ApiError('Pemasok tidak ditemukan.', 404, 'NOT_FOUND');
    supplier.isActive = false;
    return clone(supplier);
  }

  async getMenus(): Promise<Menu[]> {
    this.requireAuth();
    return clone(this.db.menus);
  }

  async createMenu(payload: MenuPayload): Promise<Menu> {
    this.requirePermission('master_menus', 'create');
    const sku = payload.sku.trim().toUpperCase();
    if (this.db.menus.some((m) => m.sku.toUpperCase() === sku)) {
      throw new ApiError(`SKU menu "${sku}" sudah terdaftar.`, 409, 'DUPLICATE_SKU');
    }
    const menuId = this.nextId('mn');
    const created: Menu = {
      id: menuId,
      sku,
      name: payload.name.trim(),
      category: payload.category.trim(),
      sellingPrice: payload.sellingPrice,
      isActive: payload.isActive ?? true,
      recipes: payload.recipes.map((r) => ({
        id: this.nextId('rcp'),
        menuId,
        rawMaterialId: r.rawMaterialId,
        qtyPerUnit: r.qtyPerUnit,
      })),
    };
    this.db.menus.push(created);
    return clone(created);
  }

  async updateMenu(id: string, payload: Partial<MenuPayload>): Promise<Menu> {
    this.requirePermission('master_menus', 'update');
    const idx = this.db.menus.findIndex((m) => m.id === id);
    if (idx === -1) throw new ApiError('Menu tidak ditemukan.', 404, 'NOT_FOUND');
    if (payload.sku) {
      const sku = payload.sku.trim().toUpperCase();
      if (this.db.menus.some((m) => m.id !== id && m.sku.toUpperCase() === sku)) {
        throw new ApiError(`SKU menu "${sku}" sudah terdaftar.`, 409, 'DUPLICATE_SKU');
      }
      payload.sku = sku;
    }
    const current = this.db.menus[idx];
    this.db.menus[idx] = {
      ...current,
      sku: payload.sku ?? current.sku,
      name: payload.name?.trim() ?? current.name,
      category: payload.category?.trim() ?? current.category,
      sellingPrice: payload.sellingPrice ?? current.sellingPrice,
      isActive: payload.isActive ?? current.isActive,
      recipes: payload.recipes
        ? payload.recipes.map((r) => ({
            id: this.nextId('rcp'),
            menuId: id,
            rawMaterialId: r.rawMaterialId,
            qtyPerUnit: r.qtyPerUnit,
          }))
        : current.recipes,
    };
    return clone(this.db.menus[idx]);
  }

  async deactivateMenu(id: string): Promise<Menu> {
    this.requirePermission('master_menus', 'delete');
    const menu = this.db.menus.find((m) => m.id === id);
    if (!menu) throw new ApiError('Menu tidak ditemukan.', 404, 'NOT_FOUND');
    menu.isActive = false;
    return clone(menu);
  }

  async getCustomers(): Promise<Customer[]> {
    this.requirePermission('master_customers', 'read');
    return clone(this.db.customers);
  }

  async createCustomer(payload: CustomerPayload): Promise<Customer> {
    this.requirePermission('master_customers', 'create');
    const created: Customer = {
      id: this.nextId('cst'),
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      address: payload.address.trim(),
      notes: payload.notes.trim(),
      isActive: payload.isActive ?? true,
    };
    this.db.customers.push(created);
    return clone(created);
  }

  async updateCustomer(id: string, payload: Partial<CustomerPayload>): Promise<Customer> {
    this.requirePermission('master_customers', 'update');
    const idx = this.db.customers.findIndex((c) => c.id === id);
    if (idx === -1) throw new ApiError('Pelanggan tidak ditemukan.', 404, 'NOT_FOUND');
    this.db.customers[idx] = { ...this.db.customers[idx], ...payload };
    return clone(this.db.customers[idx]);
  }

  async deactivateCustomer(id: string): Promise<Customer> {
    this.requirePermission('master_customers', 'delete');
    const customer = this.db.customers.find((c) => c.id === id);
    if (!customer) throw new ApiError('Pelanggan tidak ditemukan.', 404, 'NOT_FOUND');
    customer.isActive = false;
    return clone(customer);
  }

  // ==================== PROCUREMENT & SHIPMENTS ====================
  async getProcurements(): Promise<Procurement[]> {
    this.requirePermission('procurements', 'read');
    return clone(this.db.procurements);
  }

  async createProcurement(payload: CreateProcurementPayload): Promise<Procurement> {
    const session = this.requirePermission('procurements', 'create');
    if (payload.items.length === 0) {
      throw new ApiError('Minimal harus ada 1 item bahan baku.', 400, 'EMPTY_ITEMS');
    }

    const central = this.getCentralBranch();
    const procurementId = this.nextId('prc');
    const invoiceNo =
      payload.invoiceNo?.trim() ||
      `PO-${getTodayWIBDateInput().replace(/-/g, '')}-${String(this.db.procurements.length + 1).padStart(3, '0')}`;

    const items = payload.items.map((item) => {
      if (item.qty <= 0 || item.unitCost < 0) {
        throw new ApiError('Qty harus > 0 dan harga satuan >= 0.', 400, 'INVALID_LINE');
      }
      return {
        id: this.nextId('prci'),
        procurementId,
        rawMaterialId: item.rawMaterialId,
        qty: item.qty,
        unitCost: item.unitCost,
        subtotal: calculateLineSubtotal(item.qty, item.unitCost),
      };
    });

    const totalCost = calculateProcurementTotal(items);
    const now = payload.purchasedAt || toWIBISOString();

    const created: Procurement = {
      id: procurementId,
      invoiceNo,
      supplierId: payload.supplierId,
      centralBranchId: central.id,
      createdBy: session.user.id,
      purchasedAt: now,
      totalCost,
      notes: payload.notes.trim(),
      items,
    };

    // Atomic update
    for (const item of items) {
      const stock = this.getOrCreateRawStock(central.id, item.rawMaterialId);
      stock.qtyOnHand = roundQty(stock.qtyOnHand + item.qty);
      stock.updatedAt = now;
      this.recordMutation({
        branchId: central.id,
        itemType: 'RAW',
        itemId: item.rawMaterialId,
        mutationType: 'PROCUREMENT_IN',
        qtyDelta: item.qty,
        balanceAfter: stock.qtyOnHand,
        refType: 'PROCUREMENT',
        refId: invoiceNo,
        createdBy: session.user.id,
      });
    }

    this.db.procurements.unshift(created);
    return clone(created);
  }

  async getShipments(filters?: ShipmentFilterParams): Promise<Shipment[]> {
    const session = this.requireAuth();
    const canSeeShipments =
      canAccess(session.user.role, 'shipments', 'read') ||
      canAccess(session.user.role, 'receiving', 'read');
    if (!canSeeShipments) {
      throw new ApiError('Tidak memiliki akses daftar pengiriman.', 403, 'FORBIDDEN');
    }

    let list = [...this.db.shipments];
    if (session.user.role === 'CASHIER') {
      if (filters?.toBranchId && filters.toBranchId !== session.user.branchId) {
        throw new ApiError('Kasir hanya dapat melihat kiriman untuk cabangnya sendiri.', 403, 'FORBIDDEN');
      }
      list = list.filter((s) => s.toBranchId === session.user.branchId);
    } else if (filters?.toBranchId) {
      list = list.filter((s) => s.toBranchId === filters.toBranchId);
    }

    if (filters?.status && filters.status !== 'ALL') {
      list = list.filter((s) => s.status === filters.status);
    }

    return clone(list);
  }

  async createShipment(payload: CreateShipmentPayload): Promise<Shipment> {
    const session = this.requirePermission('shipments', 'create');
    const central = this.getCentralBranch();

    if (payload.toBranchId === central.id) {
      throw new ApiError('Cabang tujuan tidak boleh sama dengan Pusat.', 400, 'SAME_BRANCH');
    }
    if (payload.items.length === 0) {
      throw new ApiError('Minimal 1 bahan baku wajib dikirim.', 400, 'EMPTY_ITEMS');
    }

    // Aggregate quantities per rawMaterialId to validate total demand atomically
    const demandByMaterial = new Map<string, number>();
    for (const item of payload.items) {
      if (item.qtySent <= 0) {
        throw new ApiError('Qty kirim harus lebih besar dari 0.', 400, 'INVALID_QTY');
      }
      demandByMaterial.set(
        item.rawMaterialId,
        roundQty((demandByMaterial.get(item.rawMaterialId) ?? 0) + item.qtySent),
      );
    }

    for (const [materialId, needed] of demandByMaterial.entries()) {
      const stock = this.getOrCreateRawStock(central.id, materialId);
      if (stock.qtyOnHand < needed) {
        const mat = this.db.rawMaterials.find((m) => m.id === materialId);
        throw new ApiError(
          `Stok Pusat tidak mencukupi untuk ${mat?.name ?? materialId} (tersedia ${stock.qtyOnHand}, diminta ${needed}).`,
          400,
          'INSUFFICIENT_STOCK',
        );
      }
    }

    const shipmentId = this.nextId('shp');
    const shipmentNo = `SJ-${getTodayWIBDateInput().replace(/-/g, '')}-${String(this.db.shipments.length + 1).padStart(3, '0')}`;
    const now = toWIBISOString();

    const items = payload.items.map((item) => ({
      id: this.nextId('shpi'),
      shipmentId,
      rawMaterialId: item.rawMaterialId,
      qtySent: item.qtySent,
      qtyReceived: null,
      discrepancyQty: null,
      discrepancyNote: '',
    }));

    // Atomic deduction at Central
    for (const item of items) {
      const stock = this.getOrCreateRawStock(central.id, item.rawMaterialId);
      stock.qtyOnHand = roundQty(stock.qtyOnHand - item.qtySent);
      stock.updatedAt = now;
      this.recordMutation({
        branchId: central.id,
        itemType: 'RAW',
        itemId: item.rawMaterialId,
        mutationType: 'SHIPMENT_OUT',
        qtyDelta: -item.qtySent,
        balanceAfter: stock.qtyOnHand,
        refType: 'SHIPMENT',
        refId: shipmentNo,
        createdBy: session.user.id,
      });
    }

    const created: Shipment = {
      id: shipmentId,
      shipmentNo,
      fromBranchId: central.id,
      toBranchId: payload.toBranchId,
      sentBy: session.user.id,
      receivedBy: null,
      status: 'IN_TRANSIT',
      sentAt: now,
      receivedAt: null,
      notes: payload.notes.trim(),
      items,
    };

    this.db.shipments.unshift(created);
    return clone(created);
  }

  async confirmShipment(shipmentId: string, payload: ConfirmShipmentPayload): Promise<Shipment> {
    const session = this.requirePermission('receiving', 'update');
    const shipment = this.db.shipments.find((s) => s.id === shipmentId);
    if (!shipment) {
      throw new ApiError('Surat pengiriman tidak ditemukan.', 404, 'NOT_FOUND');
    }

    if (!canConfirmShipment(session.user, shipment.toBranchId)) {
      throw new ApiError(
        'Kasir hanya dapat mengonfirmasi penerimaan untuk cabangnya sendiri.',
        403,
        'BRANCH_ISOLATION_VIOLATION',
      );
    }

    if (shipment.status !== 'IN_TRANSIT') {
      throw new ApiError(
        'Pengiriman yang sudah dikonfirmasi bersifat final (immutable).',
        409,
        'SHIPMENT_IMMUTABLE',
      );
    }

    const evaluationInput = shipment.items.map((shipItem) => {
      const input = payload.items.find((i) => i.shipmentItemId === shipItem.id);
      if (!input) {
        throw new ApiError('Semua item pengiriman wajib dikonfirmasi.', 400, 'INCOMPLETE_CONFIRMATION');
      }
      return {
        qtySent: shipItem.qtySent,
        qtyReceived: input.qtyReceived,
        discrepancyNote: input.discrepancyNote,
      };
    });

    let evaluated;
    try {
      evaluated = evaluateShipmentReceipt(evaluationInput);
    } catch (err) {
      throw new ApiError(
        err instanceof Error ? err.message : 'Validasi penerimaan gagal.',
        400,
        'DISCREPANCY_VALIDATION_ERROR',
      );
    }

    const now = toWIBISOString();
    shipment.status = evaluated.status;
    shipment.receivedBy = session.user.id;
    shipment.receivedAt = now;

    shipment.items.forEach((shipItem, index) => {
      const evalItem = evaluated.items[index];
      shipItem.qtyReceived = evalItem.qtyReceived;
      shipItem.discrepancyQty = evalItem.discrepancyQty;
      shipItem.discrepancyNote = evalItem.discrepancyNote;

      const branchStock = this.getOrCreateRawStock(shipment.toBranchId, shipItem.rawMaterialId);
      branchStock.qtyOnHand = roundQty(branchStock.qtyOnHand + evalItem.qtyReceived);
      branchStock.updatedAt = now;

      this.recordMutation({
        branchId: shipment.toBranchId,
        itemType: 'RAW',
        itemId: shipItem.rawMaterialId,
        mutationType: 'SHIPMENT_IN',
        qtyDelta: evalItem.qtyReceived,
        balanceAfter: branchStock.qtyOnHand,
        refType: 'SHIPMENT',
        refId: shipment.shipmentNo,
        createdBy: session.user.id,
      });
    });

    return clone(shipment);
  }

  // ==================== INVENTORY & PRODUCTION ====================
  async getRawStocks(branchId?: string): Promise<BranchRawStock[]> {
    const session = this.requirePermission('inventory', 'read');
    const scopedBranch = this.enforceBranchScope(session, branchId);
    const list = scopedBranch
      ? this.db.branchRawStocks.filter((s) => s.branchId === scopedBranch)
      : this.db.branchRawStocks;
    return clone(list);
  }

  async getMenuStocks(branchId?: string): Promise<BranchMenuStock[]> {
    const session = this.requirePermission('inventory', 'read');
    const scopedBranch = this.enforceBranchScope(session, branchId);
    const list = scopedBranch
      ? this.db.branchMenuStocks.filter((s) => s.branchId === scopedBranch)
      : this.db.branchMenuStocks;
    return clone(list);
  }

  async getProductions(branchId?: string): Promise<Production[]> {
    const session = this.requirePermission('production', 'read');
    const scopedBranch = this.enforceBranchScope(session, branchId);
    const list = scopedBranch
      ? this.db.productions.filter((p) => p.branchId === scopedBranch)
      : this.db.productions;
    return clone(list);
  }

  async createProduction(payload: CreateProductionPayload): Promise<Production> {
    const session = this.requirePermission('production', 'create');
    const targetBranchId =
      session.user.role === 'CASHIER'
        ? this.enforceBranchScope(session, payload.branchId)!
        : payload.branchId || session.user.branchId;

    if (!canAccessBranch(session.user, targetBranchId)) {
      throw new ApiError('Tidak memiliki akses produksi di cabang tersebut.', 403, 'FORBIDDEN');
    }
    if (payload.qtyProduced <= 0) {
      throw new ApiError('Jumlah produksi harus lebih besar dari 0.', 400, 'INVALID_QTY');
    }
    if (payload.materials.length === 0) {
      throw new ApiError('Minimal 1 bahan baku harus tercatat untuk produksi.', 400, 'EMPTY_MATERIALS');
    }

    // Validate all materials first (atomic all-or-nothing)
    const demandByMaterial = new Map<string, number>();
    for (const mat of payload.materials) {
      if (mat.qtyUsed <= 0) {
        throw new ApiError('Pemakaian bahan baku harus lebih besar dari 0.', 400, 'INVALID_QTY');
      }
      demandByMaterial.set(
        mat.rawMaterialId,
        roundQty((demandByMaterial.get(mat.rawMaterialId) ?? 0) + mat.qtyUsed),
      );
    }

    for (const [materialId, needed] of demandByMaterial.entries()) {
      const stock = this.getOrCreateRawStock(targetBranchId, materialId);
      if (stock.qtyOnHand < needed) {
        const material = this.db.rawMaterials.find((m) => m.id === materialId);
        throw new ApiError(
          `Stok bahan "${material?.name ?? materialId}" tidak mencukupi (tersedia ${stock.qtyOnHand}, dibutuhkan ${needed}).`,
          400,
          'INSUFFICIENT_RAW_MATERIAL',
        );
      }
    }

    const productionId = this.nextId('prd');
    const productionNo = `PRD-${getTodayWIBDateInput().replace(/-/g, '')}-${String(this.db.productions.length + 1).padStart(3, '0')}`;
    const now = toWIBISOString();

    const materials = payload.materials.map((m) => ({
      id: this.nextId('prdm'),
      productionId,
      rawMaterialId: m.rawMaterialId,
      qtyUsed: m.qtyUsed,
    }));

    // Atomic deduction of raw materials
    for (const mat of materials) {
      const stock = this.getOrCreateRawStock(targetBranchId, mat.rawMaterialId);
      stock.qtyOnHand = roundQty(stock.qtyOnHand - mat.qtyUsed);
      stock.updatedAt = now;
      this.recordMutation({
        branchId: targetBranchId,
        itemType: 'RAW',
        itemId: mat.rawMaterialId,
        mutationType: 'PRODUCTION_OUT',
        qtyDelta: -mat.qtyUsed,
        balanceAfter: stock.qtyOnHand,
        refType: 'PRODUCTION',
        refId: productionNo,
        createdBy: session.user.id,
      });
    }

    // Atomic increment of menu stock
    const menuStock = this.getOrCreateMenuStock(targetBranchId, payload.menuId);
    menuStock.qtyOnHand = roundQty(menuStock.qtyOnHand + payload.qtyProduced);
    menuStock.updatedAt = now;
    this.recordMutation({
      branchId: targetBranchId,
      itemType: 'MENU',
      itemId: payload.menuId,
      mutationType: 'PRODUCTION_IN',
      qtyDelta: payload.qtyProduced,
      balanceAfter: menuStock.qtyOnHand,
      refType: 'PRODUCTION',
      refId: productionNo,
      createdBy: session.user.id,
    });

    const created: Production = {
      id: productionId,
      productionNo,
      branchId: targetBranchId,
      menuId: payload.menuId,
      qtyProduced: payload.qtyProduced,
      producedBy: session.user.id,
      producedAt: now,
      notes: payload.notes.trim(),
      materials,
    };

    this.db.productions.unshift(created);
    return clone(created);
  }

  async getStockMutations(filters?: MutationFilterParams): Promise<StockMutation[]> {
    const session = this.requirePermission('inventory', 'read');
    const scopedBranch = this.enforceBranchScope(session, filters?.branchId);

    let list = [...this.db.stockMutations];
    if (scopedBranch) {
      list = list.filter((m) => m.branchId === scopedBranch);
    }
    if (filters?.itemType) {
      list = list.filter((m) => m.itemType === filters.itemType);
    }
    if (filters?.mutationType) {
      list = list.filter((m) => m.mutationType === filters.mutationType);
    }

    return clone(list);
  }

  // ==================== BULK ORDERS ====================
  async getBulkOrders(filters?: BulkOrderFilterParams): Promise<BulkOrder[]> {
    const session = this.requirePermission('bulk_orders', 'read');
    const scopedBranch = this.enforceBranchScope(session, filters?.branchId);

    let list = [...this.db.bulkOrders];
    if (scopedBranch) {
      list = list.filter((o) => o.branchId === scopedBranch);
    }
    if (filters?.status && filters.status !== 'ALL') {
      list = list.filter((o) => o.status === filters.status);
    }
    if (filters?.startDate || filters?.endDate) {
      list = list.filter((o) => isDateWithinRange(o.pickupDate, filters.startDate, filters.endDate));
    }
    if (filters?.customerSearch?.trim()) {
      const q = filters.customerSearch.trim().toLowerCase();
      list = list.filter((o) => {
        const customer = this.db.customers.find((c) => c.id === o.customerId);
        return (
          o.orderNo.toLowerCase().includes(q) ||
          (customer?.name.toLowerCase().includes(q) ?? false)
        );
      });
    }

    return clone(list);
  }

  async getBulkOrderById(id: string): Promise<BulkOrder> {
    const session = this.requirePermission('bulk_orders', 'read');
    const order = this.db.bulkOrders.find((o) => o.id === id);
    if (!order) throw new ApiError('Pesanan partai besar tidak ditemukan.', 404, 'NOT_FOUND');
    if (!canAccessBranch(session.user, order.branchId)) {
      throw new ApiError('Tidak memiliki akses ke pesanan cabang lain.', 403, 'FORBIDDEN');
    }
    return clone(order);
  }

  async createBulkOrder(payload: CreateBulkOrderPayload): Promise<BulkOrder> {
    const session = this.requirePermission('bulk_orders', 'create');
    const targetBranchId =
      session.user.role === 'CASHIER'
        ? this.enforceBranchScope(session, payload.branchId)!
        : payload.branchId || session.user.branchId;

    if (payload.items.length === 0) {
      throw new ApiError('Minimal 1 item menu harus dipesan.', 400, 'EMPTY_ITEMS');
    }

    const orderId = this.nextId('ord');
    const orderNo = `PB-${getTodayWIBDateInput().replace(/-/g, '')}-${String(this.db.bulkOrders.length + 1).padStart(3, '0')}`;

    const items = payload.items.map((item) => {
      const menu = this.db.menus.find((m) => m.id === item.menuId);
      if (!menu) throw new ApiError('Menu tidak ditemukan.', 404, 'MENU_NOT_FOUND');
      return {
        id: this.nextId('ordi'),
        bulkOrderId: orderId,
        menuId: item.menuId,
        qty: item.qty,
        unitPrice: menu.sellingPrice,
        subtotal: calculateLineSubtotal(item.qty, menu.sellingPrice),
      };
    });

    const totalAmount = calculatePosTotal(items);
    const paidAmount = Math.max(0, Math.min(payload.paidAmount, totalAmount));
    const paymentStatus = derivePaymentStatus(totalAmount, paidAmount);

    const created: BulkOrder = {
      id: orderId,
      orderNo,
      branchId: targetBranchId,
      customerId: payload.customerId,
      pickupDate: payload.pickupDate,
      status: 'RECEIVED',
      totalAmount,
      paidAmount,
      paymentMethod: payload.paymentMethod,
      paymentStatus,
      createdBy: session.user.id,
      createdAt: toWIBISOString(),
      notes: payload.notes.trim(),
      items,
    };

    this.db.bulkOrders.unshift(created);
    return clone(created);
  }

  async updateBulkOrderPayment(
    id: string,
    payload: UpdateBulkOrderPaymentPayload,
  ): Promise<BulkOrder> {
    const session = this.requirePermission('bulk_orders', 'update');
    const order = this.db.bulkOrders.find((o) => o.id === id);
    if (!order) throw new ApiError('Pesanan tidak ditemukan.', 404, 'NOT_FOUND');
    if (!canAccessBranch(session.user, order.branchId)) {
      throw new ApiError('Tidak memiliki akses ke pesanan cabang lain.', 403, 'FORBIDDEN');
    }
    if (payload.paidAmount < 0) {
      throw new ApiError('Nominal pembayaran tidak boleh negatif.', 400, 'INVALID_PAYMENT');
    }
    order.paidAmount = payload.paidAmount;
    if (payload.paymentMethod) {
      order.paymentMethod = payload.paymentMethod;
    }
    order.paymentStatus = derivePaymentStatus(order.totalAmount, order.paidAmount);
    return clone(order);
  }

  async advanceBulkOrderStatus(id: string, nextStatus: BulkOrderStatus): Promise<BulkOrder> {
    const session = this.requirePermission('bulk_orders', 'update');
    const order = this.db.bulkOrders.find((o) => o.id === id);
    if (!order) throw new ApiError('Pesanan tidak ditemukan.', 404, 'NOT_FOUND');
    if (!canAccessBranch(session.user, order.branchId)) {
      throw new ApiError('Tidak memiliki akses ke pesanan cabang lain.', 403, 'FORBIDDEN');
    }

    try {
      assertValidBulkOrderTransition(order.status, nextStatus, order.paymentStatus);
    } catch (err) {
      throw new ApiError(
        err instanceof Error ? err.message : 'Transisi status tidak valid.',
        400,
        'INVALID_STATUS_TRANSITION',
      );
    }

    if (nextStatus === 'COMPLETED') {
      const alreadyDeducted = this.db.stockMutations.some(
        (m) => m.mutationType === 'BULK_ORDER_OUT' && m.refId === order.orderNo,
      );

      if (!alreadyDeducted) {
        // Validate stock atomically
        for (const item of order.items) {
          const stock = this.getOrCreateMenuStock(order.branchId, item.menuId);
          if (stock.qtyOnHand < item.qty) {
            const menu = this.db.menus.find((m) => m.id === item.menuId);
            throw new ApiError(
              `Stok menu "${menu?.name ?? item.menuId}" tidak mencukupi untuk menyelesaikan pesanan (tersedia ${stock.qtyOnHand}, dibutuhkan ${item.qty}).`,
              400,
              'INSUFFICIENT_MENU_STOCK',
            );
          }
        }

        const now = toWIBISOString();
        for (const item of order.items) {
          const stock = this.getOrCreateMenuStock(order.branchId, item.menuId);
          stock.qtyOnHand = roundQty(stock.qtyOnHand - item.qty);
          stock.updatedAt = now;
          this.recordMutation({
            branchId: order.branchId,
            itemType: 'MENU',
            itemId: item.menuId,
            mutationType: 'BULK_ORDER_OUT',
            qtyDelta: -item.qty,
            balanceAfter: stock.qtyOnHand,
            refType: 'BULK_ORDER',
            refId: order.orderNo,
            createdBy: session.user.id,
          });
        }
      }
    }

    order.status = nextStatus;
    return clone(order);
  }

  // ==================== POS RETAIL ====================
  async getSales(branchId?: string): Promise<SalesTransaction[]> {
    const session = this.requirePermission('pos', 'read');
    const scopedBranch = this.enforceBranchScope(session, branchId);
    const list = scopedBranch
      ? this.db.sales.filter((s) => s.branchId === scopedBranch)
      : this.db.sales;
    return clone(list);
  }

  async createSale(payload: CreatePosSalePayload): Promise<SalesTransaction> {
    const session = this.requirePermission('pos', 'create');
    const targetBranchId = this.enforceBranchScope(session, payload.branchId) ?? session.user.branchId;

    if (payload.items.length === 0) {
      throw new ApiError('Keranjang belanja tidak boleh kosong.', 400, 'EMPTY_CART');
    }

    const saleId = this.nextId('sl');
    const receiptNo = `STR-${getTodayWIBDateInput().replace(/-/g, '')}-${String(this.db.sales.length + 1).padStart(3, '0')}`;

    // Build items & check stock atomically
    const demandByMenu = new Map<string, number>();
    const items = payload.items.map((item) => {
      if (item.qty <= 0) {
        throw new ApiError('Qty item harus lebih besar dari 0.', 400, 'INVALID_QTY');
      }
      const menu = this.db.menus.find((m) => m.id === item.menuId && m.isActive);
      if (!menu) throw new ApiError('Menu tidak tersedia.', 404, 'MENU_NOT_FOUND');

      demandByMenu.set(item.menuId, roundQty((demandByMenu.get(item.menuId) ?? 0) + item.qty));
      return {
        id: this.nextId('sli'),
        saleId,
        menuId: item.menuId,
        qty: item.qty,
        unitPrice: menu.sellingPrice,
        subtotal: calculateLineSubtotal(item.qty, menu.sellingPrice),
      };
    });

    for (const [menuId, needed] of demandByMenu.entries()) {
      const stock = this.getOrCreateMenuStock(targetBranchId, menuId);
      if (stock.qtyOnHand < needed) {
        const menu = this.db.menus.find((m) => m.id === menuId);
        throw new ApiError(
          `Stok "${menu?.name ?? menuId}" tidak mencukupi (tersedia ${stock.qtyOnHand}, diminta ${needed}).`,
          400,
          'INSUFFICIENT_MENU_STOCK',
        );
      }
    }

    const totalAmount = calculatePosTotal(items);
    let changeAmount: number;
    try {
      changeAmount = calculatePosChange(totalAmount, payload.amountPaid, payload.paymentStatus);
    } catch (err) {
      throw new ApiError(
        err instanceof Error ? err.message : 'Nominal pembayaran tidak valid.',
        400,
        'INSUFFICIENT_PAYMENT',
      );
    }

    const now = toWIBISOString();
    for (const item of items) {
      const stock = this.getOrCreateMenuStock(targetBranchId, item.menuId);
      stock.qtyOnHand = roundQty(stock.qtyOnHand - item.qty);
      stock.updatedAt = now;
      this.recordMutation({
        branchId: targetBranchId,
        itemType: 'MENU',
        itemId: item.menuId,
        mutationType: 'SALE_OUT',
        qtyDelta: -item.qty,
        balanceAfter: stock.qtyOnHand,
        refType: 'SALE',
        refId: receiptNo,
        createdBy: session.user.id,
      });
    }

    const created: SalesTransaction = {
      id: saleId,
      receiptNo,
      branchId: targetBranchId,
      cashierId: session.user.id,
      totalAmount,
      amountPaid: payload.amountPaid,
      changeAmount,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      soldAt: now,
      items,
    };

    this.db.sales.unshift(created);
    return clone(created);
  }

  // ==================== DASHBOARD & REPORTS ====================
  async getDashboardSummary(branchId?: string): Promise<DashboardSummary> {
    const session = this.requirePermission('dashboard', 'read');
    const scopedBranch = this.enforceBranchScope(session, branchId);
    const today = getTodayWIBDateInput();
    const monthPrefix = today.slice(0, 7);

    const salesInScope = this.db.sales.filter(
      (s) => (!scopedBranch || s.branchId === scopedBranch) && s.paymentStatus === 'PAID',
    );
    const completedOrdersInScope = this.db.bulkOrders.filter(
      (o) =>
        (!scopedBranch || o.branchId === scopedBranch) &&
        o.status === 'COMPLETED' &&
        o.paymentStatus === 'PAID',
    );

    const todaySalesTotal =
      salesInScope
        .filter((s) => s.soldAt.slice(0, 10) === today)
        .reduce((acc, s) => acc + s.totalAmount, 0) +
      completedOrdersInScope
        .filter((o) => o.pickupDate.slice(0, 10) === today)
        .reduce((acc, o) => acc + o.totalAmount, 0);

    const monthSalesTotal =
      salesInScope
        .filter((s) => s.soldAt.slice(0, 7) === monthPrefix)
        .reduce((acc, s) => acc + s.totalAmount, 0) +
      completedOrdersInScope
        .filter((o) => o.pickupDate.slice(0, 7) === monthPrefix)
        .reduce((acc, o) => acc + o.totalAmount, 0);

    const activeBulkOrdersCount = this.db.bulkOrders.filter(
      (o) => (!scopedBranch || o.branchId === scopedBranch) && o.status !== 'COMPLETED',
    ).length;

    const lowStockAlerts: LowStockAlertItem[] = [];
    for (const stock of this.db.branchRawStocks) {
      if (scopedBranch && stock.branchId !== scopedBranch) continue;
      const mat = this.db.rawMaterials.find((m) => m.id === stock.rawMaterialId && m.isActive);
      if (!mat) continue;
      if (isLowStock(stock.qtyOnHand, mat.minStockThreshold)) {
        const branch = this.db.branches.find((b) => b.id === stock.branchId);
        const unit = this.db.units.find((u) => u.id === mat.unitId);
        lowStockAlerts.push({
          branchId: stock.branchId,
          branchName: branch?.name ?? stock.branchId,
          rawMaterialId: mat.id,
          sku: mat.sku,
          materialName: mat.name,
          unitSymbol: unit?.symbol ?? '',
          qtyOnHand: stock.qtyOnHand,
          minStockThreshold: mat.minStockThreshold,
        });
      }
    }

    const discrepancyCount = this.db.shipments.filter(
      (s) =>
        s.status === 'DISCREPANCY' &&
        (!scopedBranch || s.toBranchId === scopedBranch || s.fromBranchId === scopedBranch),
    ).length;

    // Aggregate sales trend by date + branch
    const trendMap = new Map<string, { date: string; branchId: string; branchName: string; total: number }>();
    const addToTrend = (date: string, bId: string, amount: number) => {
      const key = `${date}__${bId}`;
      const existing = trendMap.get(key);
      if (existing) {
        existing.total += amount;
      } else {
        const branch = this.db.branches.find((b) => b.id === bId);
        trendMap.set(key, {
          date,
          branchId: bId,
          branchName: branch?.name ?? bId,
          total: amount,
        });
      }
    };

    for (const sale of salesInScope) {
      addToTrend(sale.soldAt.slice(0, 10), sale.branchId, sale.totalAmount);
    }
    for (const order of completedOrdersInScope) {
      addToTrend(order.pickupDate.slice(0, 10), order.branchId, order.totalAmount);
    }

    const salesTrendByBranch = Array.from(trendMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    return {
      todaySalesTotal,
      monthSalesTotal,
      activeBulkOrdersCount,
      lowStockCount: lowStockAlerts.length,
      discrepancyCount,
      salesTrendByBranch,
      lowStockAlerts,
    };
  }

  async getSalesReport(filters?: ReportFilterParams): Promise<SalesReportData> {
    const session = this.requirePermission('reports', 'read');
    const scopedBranch = this.enforceBranchScope(session, filters?.branchId);

    const paymentBreakdown: Record<PaymentMethod, { count: number; total: number }> = {
      CASH: { count: 0, total: 0 },
      TRANSFER: { count: 0, total: 0 },
      QRIS_MANUAL: { count: 0, total: 0 },
    };

    const rows: SalesReportData['rows'] = [];
    let retailRevenue = 0;
    let bulkOrderRevenue = 0;

    for (const sale of this.db.sales) {
      if (scopedBranch && sale.branchId !== scopedBranch) continue;
      if (!isDateWithinRange(sale.soldAt, filters?.startDate, filters?.endDate)) continue;
      const branch = this.db.branches.find((b) => b.id === sale.branchId);
      rows.push({
        id: sale.id,
        refNo: sale.receiptNo,
        source: 'RETAIL',
        branchId: sale.branchId,
        branchName: branch?.name ?? sale.branchId,
        date: sale.soldAt,
        paymentMethod: sale.paymentMethod,
        paymentStatus: sale.paymentStatus,
        totalAmount: sale.totalAmount,
      });
      if (sale.paymentStatus === 'PAID') {
        retailRevenue += sale.totalAmount;
        paymentBreakdown[sale.paymentMethod].count += 1;
        paymentBreakdown[sale.paymentMethod].total += sale.totalAmount;
      }
    }

    for (const order of this.db.bulkOrders) {
      if (order.status !== 'COMPLETED') continue;
      if (scopedBranch && order.branchId !== scopedBranch) continue;
      if (!isDateWithinRange(order.pickupDate, filters?.startDate, filters?.endDate)) continue;
      const branch = this.db.branches.find((b) => b.id === order.branchId);
      rows.push({
        id: order.id,
        refNo: order.orderNo,
        source: 'BULK_ORDER',
        branchId: order.branchId,
        branchName: branch?.name ?? order.branchId,
        date: `${order.pickupDate}T12:00:00+07:00`,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        totalAmount: order.totalAmount,
      });
      if (order.paymentStatus === 'PAID') {
        bulkOrderRevenue += order.totalAmount;
        paymentBreakdown[order.paymentMethod].count += 1;
        paymentBreakdown[order.paymentMethod].total += order.totalAmount;
      }
    }

    rows.sort((a, b) => b.date.localeCompare(a.date));

    return {
      totalRevenue: retailRevenue + bulkOrderRevenue,
      retailRevenue,
      bulkOrderRevenue,
      totalTransactions: rows.length,
      paymentBreakdown,
      rows,
    };
  }

  async getProcurementReport(filters?: ReportFilterParams): Promise<ProcurementReportData> {
    this.requirePermission('reports', 'read');
    const filtered = this.db.procurements.filter((p) =>
      isDateWithinRange(p.purchasedAt, filters?.startDate, filters?.endDate),
    );

    const supplierMap = new Map<
      string,
      { supplierId: string; supplierName: string; procurementCount: number; totalCost: number }
    >();
    const materialMap = new Map<
      string,
      {
        rawMaterialId: string;
        materialName: string;
        unitSymbol: string;
        totalQty: number;
        totalCost: number;
      }
    >();

    let totalCost = 0;
    const rows: ProcurementReportData['rows'] = [];

    for (const prc of filtered) {
      totalCost += prc.totalCost;
      const supplier = this.db.suppliers.find((s) => s.id === prc.supplierId);
      const supName = supplier?.name ?? prc.supplierId;

      const supEntry = supplierMap.get(prc.supplierId) ?? {
        supplierId: prc.supplierId,
        supplierName: supName,
        procurementCount: 0,
        totalCost: 0,
      };
      supEntry.procurementCount += 1;
      supEntry.totalCost += prc.totalCost;
      supplierMap.set(prc.supplierId, supEntry);

      for (const item of prc.items) {
        const mat = this.db.rawMaterials.find((m) => m.id === item.rawMaterialId);
        const unit = this.db.units.find((u) => u.id === mat?.unitId);
        const matEntry = materialMap.get(item.rawMaterialId) ?? {
          rawMaterialId: item.rawMaterialId,
          materialName: mat?.name ?? item.rawMaterialId,
          unitSymbol: unit?.symbol ?? '',
          totalQty: 0,
          totalCost: 0,
        };
        matEntry.totalQty = roundQty(matEntry.totalQty + item.qty);
        matEntry.totalCost += item.subtotal;
        materialMap.set(item.rawMaterialId, matEntry);
      }

      rows.push({
        id: prc.id,
        invoiceNo: prc.invoiceNo,
        purchasedAt: prc.purchasedAt,
        supplierName: supName,
        itemCount: prc.items.length,
        totalCost: prc.totalCost,
        notes: prc.notes,
      });
    }

    return {
      totalCost,
      totalProcurements: filtered.length,
      bySupplier: Array.from(supplierMap.values()),
      byMaterial: Array.from(materialMap.values()),
      rows,
    };
  }

  async getStockReport(filters?: ReportFilterParams): Promise<StockReportData> {
    const session = this.requirePermission('reports', 'read');
    const scopedBranch = this.enforceBranchScope(session, filters?.branchId);

    const rawStocks = this.db.branchRawStocks
      .filter((s) => !scopedBranch || s.branchId === scopedBranch)
      .map((s) => {
        const branch = this.db.branches.find((b) => b.id === s.branchId);
        const mat = this.db.rawMaterials.find((m) => m.id === s.rawMaterialId);
        const unit = this.db.units.find((u) => u.id === mat?.unitId);
        const threshold = mat?.minStockThreshold ?? 0;
        return {
          branchId: s.branchId,
          branchName: branch?.name ?? s.branchId,
          rawMaterialId: s.rawMaterialId,
          sku: mat?.sku ?? '',
          materialName: mat?.name ?? s.rawMaterialId,
          unitSymbol: unit?.symbol ?? '',
          qtyOnHand: s.qtyOnHand,
          minStockThreshold: threshold,
          isLowStock: isLowStock(s.qtyOnHand, threshold),
        };
      });

    const menuStocks = this.db.branchMenuStocks
      .filter((s) => !scopedBranch || s.branchId === scopedBranch)
      .map((s) => {
        const branch = this.db.branches.find((b) => b.id === s.branchId);
        const menu = this.db.menus.find((m) => m.id === s.menuId);
        return {
          branchId: s.branchId,
          branchName: branch?.name ?? s.branchId,
          menuId: s.menuId,
          sku: menu?.sku ?? '',
          menuName: menu?.name ?? s.menuId,
          category: menu?.category ?? '',
          qtyOnHand: s.qtyOnHand,
          sellingPrice: menu?.sellingPrice ?? 0,
        };
      });

    return { rawStocks, menuStocks };
  }

  async getDiscrepancyReport(filters?: ReportFilterParams): Promise<DiscrepancyReportData> {
    const session = this.requirePermission('reports', 'read');
    const scopedBranch = this.enforceBranchScope(session, filters?.branchId);

    const confirmedShipments = this.db.shipments.filter((s) => {
      if (s.status === 'IN_TRANSIT') return false;
      if (scopedBranch && s.toBranchId !== scopedBranch) return false;
      return isDateWithinRange(s.sentAt, filters?.startDate, filters?.endDate);
    });

    const accuracyMap = new Map<
      string,
      {
        branchId: string;
        branchName: string;
        totalConfirmedShipments: number;
        exactMatchShipments: number;
        discrepancyShipments: number;
        accuracyPercent: number;
      }
    >();

    const rows: DiscrepancyReportRow[] = [];
    let totalDiscrepancyShipments = 0;

    for (const shipment of confirmedShipments) {
      const toBranch = this.db.branches.find((b) => b.id === shipment.toBranchId);
      const entry = accuracyMap.get(shipment.toBranchId) ?? {
        branchId: shipment.toBranchId,
        branchName: toBranch?.name ?? shipment.toBranchId,
        totalConfirmedShipments: 0,
        exactMatchShipments: 0,
        discrepancyShipments: 0,
        accuracyPercent: 100,
      };
      entry.totalConfirmedShipments += 1;
      if (shipment.status === 'DISCREPANCY') {
        entry.discrepancyShipments += 1;
        totalDiscrepancyShipments += 1;
      } else {
        entry.exactMatchShipments += 1;
      }
      entry.accuracyPercent = Math.round(
        (entry.exactMatchShipments / entry.totalConfirmedShipments) * 100,
      );
      accuracyMap.set(shipment.toBranchId, entry);

      if (shipment.status === 'DISCREPANCY') {
        const sender = this.db.users.find((u) => u.id === shipment.sentBy);
        const receiver = this.db.users.find((u) => u.id === shipment.receivedBy);

        for (const item of shipment.items) {
          if (item.discrepancyQty !== null && item.discrepancyQty !== 0) {
            const mat = this.db.rawMaterials.find((m) => m.id === item.rawMaterialId);
            const unit = this.db.units.find((u) => u.id === mat?.unitId);
            rows.push({
              shipmentId: shipment.id,
              shipmentNo: shipment.shipmentNo,
              sentAt: shipment.sentAt,
              receivedAt: shipment.receivedAt,
              toBranchId: shipment.toBranchId,
              toBranchName: toBranch?.name ?? shipment.toBranchId,
              rawMaterialId: item.rawMaterialId,
              materialName: mat?.name ?? item.rawMaterialId,
              unitSymbol: unit?.symbol ?? '',
              qtySent: item.qtySent,
              qtyReceived: item.qtyReceived ?? 0,
              discrepancyQty: item.discrepancyQty,
              discrepancyNote: item.discrepancyNote,
              sentByName: sender?.employeeName ?? shipment.sentBy,
              receivedByName: receiver?.employeeName ?? shipment.receivedBy ?? '-',
            });
          }
        }
      }
    }

    return {
      totalDiscrepancyShipments,
      totalDiscrepancyItems: rows.length,
      branchAccuracy: Array.from(accuracyMap.values()),
      rows,
    };
  }
}

class HttpDataAdapter implements DataAdapter {
  async login(payload: LoginPayload): Promise<AuthSession> {
    const session = await apiRequest<AuthSession>(API_ENDPOINTS.AUTH.LOGIN, {
      method: 'POST',
      body: payload,
    });
    setApiAuthToken(session.token);
    return session;
  }
  async logout(): Promise<void> {
    try {
      await apiRequest<void>(API_ENDPOINTS.AUTH.LOGOUT, { method: 'POST' });
    } finally {
      setApiAuthToken(null);
    }
  }
  async getSession(): Promise<AuthSession | null> {
    if (!getApiAuthToken()) return null;
    return apiRequest<AuthSession>(API_ENDPOINTS.AUTH.ME);
  }

  getBranches = () => apiRequest<Branch[]>(API_ENDPOINTS.MASTER.BRANCHES);
  createBranch = (payload: BranchPayload) =>
    apiRequest<Branch>(API_ENDPOINTS.MASTER.BRANCHES, { method: 'POST', body: payload });
  updateBranch = (id: string, payload: Partial<BranchPayload>) =>
    apiRequest<Branch>(`${API_ENDPOINTS.MASTER.BRANCHES}/${id}`, { method: 'PUT', body: payload });
  deactivateBranch = (id: string) =>
    apiRequest<Branch>(`${API_ENDPOINTS.MASTER.BRANCHES}/${id}`, { method: 'DELETE' });

  getUsers = () => apiRequest<User[]>(API_ENDPOINTS.MASTER.USERS);
  createUser = (payload: UserPayload) =>
    apiRequest<User>(API_ENDPOINTS.MASTER.USERS, { method: 'POST', body: payload });
  updateUser = (id: string, payload: Partial<UserPayload>) =>
    apiRequest<User>(`${API_ENDPOINTS.MASTER.USERS}/${id}`, { method: 'PUT', body: payload });
  deactivateUser = (id: string) =>
    apiRequest<User>(`${API_ENDPOINTS.MASTER.USERS}/${id}`, { method: 'DELETE' });

  getUnits = () => apiRequest<Unit[]>(API_ENDPOINTS.MASTER.UNITS);
  createUnit = (payload: UnitPayload) =>
    apiRequest<Unit>(API_ENDPOINTS.MASTER.UNITS, { method: 'POST', body: payload });
  updateUnit = (id: string, payload: Partial<UnitPayload>) =>
    apiRequest<Unit>(`${API_ENDPOINTS.MASTER.UNITS}/${id}`, { method: 'PUT', body: payload });
  deactivateUnit = (id: string) =>
    apiRequest<Unit>(`${API_ENDPOINTS.MASTER.UNITS}/${id}`, { method: 'DELETE' });

  getRawMaterials = () => apiRequest<RawMaterial[]>(API_ENDPOINTS.MASTER.RAW_MATERIALS);
  createRawMaterial = (payload: RawMaterialPayload) =>
    apiRequest<RawMaterial>(API_ENDPOINTS.MASTER.RAW_MATERIALS, { method: 'POST', body: payload });
  updateRawMaterial = (id: string, payload: Partial<RawMaterialPayload>) =>
    apiRequest<RawMaterial>(`${API_ENDPOINTS.MASTER.RAW_MATERIALS}/${id}`, {
      method: 'PUT',
      body: payload,
    });
  deactivateRawMaterial = (id: string) =>
    apiRequest<RawMaterial>(`${API_ENDPOINTS.MASTER.RAW_MATERIALS}/${id}`, { method: 'DELETE' });

  getSuppliers = () => apiRequest<Supplier[]>(API_ENDPOINTS.MASTER.SUPPLIERS);
  createSupplier = (payload: SupplierPayload) =>
    apiRequest<Supplier>(API_ENDPOINTS.MASTER.SUPPLIERS, { method: 'POST', body: payload });
  updateSupplier = (id: string, payload: Partial<SupplierPayload>) =>
    apiRequest<Supplier>(`${API_ENDPOINTS.MASTER.SUPPLIERS}/${id}`, {
      method: 'PUT',
      body: payload,
    });
  deactivateSupplier = (id: string) =>
    apiRequest<Supplier>(`${API_ENDPOINTS.MASTER.SUPPLIERS}/${id}`, { method: 'DELETE' });

  getMenus = () => apiRequest<Menu[]>(API_ENDPOINTS.MASTER.MENUS);
  createMenu = (payload: MenuPayload) =>
    apiRequest<Menu>(API_ENDPOINTS.MASTER.MENUS, { method: 'POST', body: payload });
  updateMenu = (id: string, payload: Partial<MenuPayload>) =>
    apiRequest<Menu>(`${API_ENDPOINTS.MASTER.MENUS}/${id}`, { method: 'PUT', body: payload });
  deactivateMenu = (id: string) =>
    apiRequest<Menu>(`${API_ENDPOINTS.MASTER.MENUS}/${id}`, { method: 'DELETE' });

  getCustomers = () => apiRequest<Customer[]>(API_ENDPOINTS.MASTER.CUSTOMERS);
  createCustomer = (payload: CustomerPayload) =>
    apiRequest<Customer>(API_ENDPOINTS.MASTER.CUSTOMERS, { method: 'POST', body: payload });
  updateCustomer = (id: string, payload: Partial<CustomerPayload>) =>
    apiRequest<Customer>(`${API_ENDPOINTS.MASTER.CUSTOMERS}/${id}`, {
      method: 'PUT',
      body: payload,
    });
  deactivateCustomer = (id: string) =>
    apiRequest<Customer>(`${API_ENDPOINTS.MASTER.CUSTOMERS}/${id}`, { method: 'DELETE' });

  getProcurements = () => apiRequest<Procurement[]>(API_ENDPOINTS.PROCUREMENT.PURCHASES);
  createProcurement = (payload: CreateProcurementPayload) =>
    apiRequest<Procurement>(API_ENDPOINTS.PROCUREMENT.PURCHASES, { method: 'POST', body: payload });
  getShipments = (filters?: ShipmentFilterParams) =>
    apiRequest<Shipment[]>(API_ENDPOINTS.PROCUREMENT.SHIPMENTS, {
      query: { status: filters?.status, toBranchId: filters?.toBranchId },
    });
  createShipment = (payload: CreateShipmentPayload) =>
    apiRequest<Shipment>(API_ENDPOINTS.PROCUREMENT.SHIPMENTS, { method: 'POST', body: payload });
  confirmShipment = (shipmentId: string, payload: ConfirmShipmentPayload) =>
    apiRequest<Shipment>(API_ENDPOINTS.PROCUREMENT.CONFIRM_SHIPMENT(shipmentId), {
      method: 'POST',
      body: payload,
    });

  getRawStocks = (branchId?: string) =>
    apiRequest<BranchRawStock[]>(API_ENDPOINTS.INVENTORY.RAW_STOCKS, { query: { branchId } });
  getMenuStocks = (branchId?: string) =>
    apiRequest<BranchMenuStock[]>(API_ENDPOINTS.INVENTORY.MENU_STOCKS, { query: { branchId } });
  getProductions = (branchId?: string) =>
    apiRequest<Production[]>(API_ENDPOINTS.INVENTORY.PRODUCTIONS, { query: { branchId } });
  createProduction = (payload: CreateProductionPayload) =>
    apiRequest<Production>(API_ENDPOINTS.INVENTORY.PRODUCTIONS, { method: 'POST', body: payload });
  getStockMutations = (filters?: MutationFilterParams) =>
    apiRequest<StockMutation[]>(API_ENDPOINTS.INVENTORY.MUTATIONS, {
      query: {
        branchId: filters?.branchId,
        itemType: filters?.itemType,
        mutationType: filters?.mutationType,
      },
    });

  getBulkOrders = (filters?: BulkOrderFilterParams) =>
    apiRequest<BulkOrder[]>(API_ENDPOINTS.ORDERS.LIST, {
      query: {
        status: filters?.status,
        branchId: filters?.branchId,
        customerSearch: filters?.customerSearch,
        startDate: filters?.startDate,
        endDate: filters?.endDate,
      },
    });
  getBulkOrderById = (id: string) => apiRequest<BulkOrder>(API_ENDPOINTS.ORDERS.DETAIL(id));
  createBulkOrder = (payload: CreateBulkOrderPayload) =>
    apiRequest<BulkOrder>(API_ENDPOINTS.ORDERS.LIST, { method: 'POST', body: payload });
  updateBulkOrderPayment = (id: string, payload: UpdateBulkOrderPaymentPayload) =>
    apiRequest<BulkOrder>(API_ENDPOINTS.ORDERS.PAYMENT(id), { method: 'PATCH', body: payload });
  advanceBulkOrderStatus = (id: string, nextStatus: BulkOrderStatus) =>
    apiRequest<BulkOrder>(API_ENDPOINTS.ORDERS.STATUS(id), {
      method: 'PATCH',
      body: { status: nextStatus },
    });

  getSales = (branchId?: string) =>
    apiRequest<SalesTransaction[]>(API_ENDPOINTS.POS.SALES, { query: { branchId } });
  createSale = (payload: CreatePosSalePayload) =>
    apiRequest<SalesTransaction>(API_ENDPOINTS.POS.SALES, { method: 'POST', body: payload });

  getDashboardSummary = (branchId?: string) =>
    apiRequest<DashboardSummary>(API_ENDPOINTS.REPORTS.DASHBOARD, { query: { branchId } });
  getSalesReport = (filters?: ReportFilterParams) =>
    apiRequest<SalesReportData>(API_ENDPOINTS.REPORTS.SALES, {
      query: { ...filters },
    });
  getProcurementReport = (filters?: ReportFilterParams) =>
    apiRequest<ProcurementReportData>(API_ENDPOINTS.REPORTS.PROCUREMENT, {
      query: { ...filters },
    });
  getStockReport = (filters?: ReportFilterParams) =>
    apiRequest<StockReportData>(API_ENDPOINTS.REPORTS.STOCK, {
      query: { ...filters },
    });
  getDiscrepancyReport = (filters?: ReportFilterParams) =>
    apiRequest<DiscrepancyReportData>(API_ENDPOINTS.REPORTS.DISCREPANCY, {
      query: { ...filters },
    });
}

const mockAdapterInstance = new MockDataAdapter();
const httpAdapterInstance = new HttpDataAdapter();

export function getDataAdapter(): DataAdapter {
  return process.env.NEXT_PUBLIC_API_MODE === 'api' ? httpAdapterInstance : mockAdapterInstance;
}

export function resetMockDatabase(): void {
  mockAdapterInstance.reset();
}
