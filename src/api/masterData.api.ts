import { getDataAdapter } from './dataAdapter';
import type {
  BranchPayload,
  CustomerPayload,
  MenuPayload,
  RawMaterialPayload,
  SupplierPayload,
  UnitPayload,
  UserPayload,
} from './types';

export const masterDataApi = {
  // Branches
  getBranches: () => getDataAdapter().getBranches(),
  createBranch: (payload: BranchPayload) => getDataAdapter().createBranch(payload),
  updateBranch: (id: string, payload: Partial<BranchPayload>) =>
    getDataAdapter().updateBranch(id, payload),
  deactivateBranch: (id: string) => getDataAdapter().deactivateBranch(id),

  // Users
  getUsers: () => getDataAdapter().getUsers(),
  createUser: (payload: UserPayload) => getDataAdapter().createUser(payload),
  updateUser: (id: string, payload: Partial<UserPayload>) =>
    getDataAdapter().updateUser(id, payload),
  deactivateUser: (id: string) => getDataAdapter().deactivateUser(id),

  // Units
  getUnits: () => getDataAdapter().getUnits(),
  createUnit: (payload: UnitPayload) => getDataAdapter().createUnit(payload),
  updateUnit: (id: string, payload: Partial<UnitPayload>) =>
    getDataAdapter().updateUnit(id, payload),
  deactivateUnit: (id: string) => getDataAdapter().deactivateUnit(id),

  // Raw Materials
  getRawMaterials: () => getDataAdapter().getRawMaterials(),
  createRawMaterial: (payload: RawMaterialPayload) =>
    getDataAdapter().createRawMaterial(payload),
  updateRawMaterial: (id: string, payload: Partial<RawMaterialPayload>) =>
    getDataAdapter().updateRawMaterial(id, payload),
  deactivateRawMaterial: (id: string) => getDataAdapter().deactivateRawMaterial(id),

  // Suppliers
  getSuppliers: () => getDataAdapter().getSuppliers(),
  createSupplier: (payload: SupplierPayload) => getDataAdapter().createSupplier(payload),
  updateSupplier: (id: string, payload: Partial<SupplierPayload>) =>
    getDataAdapter().updateSupplier(id, payload),
  deactivateSupplier: (id: string) => getDataAdapter().deactivateSupplier(id),

  // Menus
  getMenus: () => getDataAdapter().getMenus(),
  createMenu: (payload: MenuPayload) => getDataAdapter().createMenu(payload),
  updateMenu: (id: string, payload: Partial<MenuPayload>) =>
    getDataAdapter().updateMenu(id, payload),
  deactivateMenu: (id: string) => getDataAdapter().deactivateMenu(id),

  // Customers
  getCustomers: () => getDataAdapter().getCustomers(),
  createCustomer: (payload: CustomerPayload) => getDataAdapter().createCustomer(payload),
  updateCustomer: (id: string, payload: Partial<CustomerPayload>) =>
    getDataAdapter().updateCustomer(id, payload),
  deactivateCustomer: (id: string) => getDataAdapter().deactivateCustomer(id),
};
