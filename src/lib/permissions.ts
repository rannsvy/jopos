import type { User, UserRole } from '@/types/domain';

export type Resource =
  | 'dashboard'
  | 'master_branches'
  | 'master_users'
  | 'master_units'
  | 'master_raw_materials'
  | 'master_menus'
  | 'master_suppliers'
  | 'master_customers'
  | 'procurements'
  | 'shipments'
  | 'receiving'
  | 'inventory'
  | 'production'
  | 'bulk_orders'
  | 'pos'
  | 'reports';

export type Action = 'read' | 'create' | 'update' | 'delete' | 'export';

type RolePermissionMap = Record<Resource, readonly Action[]>;

const PERMISSION_MATRIX: Record<UserRole, RolePermissionMap> = {
  OWNER: {
    dashboard: ['read'],
    master_branches: ['read'],
    master_users: ['read'],
    master_units: ['read'],
    master_raw_materials: ['read'],
    master_menus: ['read'],
    master_suppliers: ['read'],
    master_customers: ['read'],
    procurements: ['read'],
    shipments: ['read'],
    receiving: ['read'],
    inventory: ['read'],
    production: ['read'],
    bulk_orders: ['read'],
    pos: ['read'],
    reports: ['read', 'export'],
  },
  ADMIN: {
    dashboard: ['read'],
    master_branches: ['read', 'create', 'update', 'delete'],
    master_users: ['read', 'create', 'update', 'delete'],
    master_units: ['read', 'create', 'update', 'delete'],
    master_raw_materials: ['read', 'create', 'update', 'delete'],
    master_menus: ['read', 'create', 'update', 'delete'],
    master_suppliers: ['read', 'create', 'update', 'delete'],
    master_customers: ['read', 'create', 'update', 'delete'],
    procurements: ['read', 'create'],
    shipments: ['read', 'create'],
    receiving: ['read'],
    inventory: ['read', 'create', 'update', 'delete'],
    production: ['read', 'create', 'update', 'delete'],
    bulk_orders: ['read', 'create', 'update', 'delete'],
    pos: ['read'],
    reports: ['read', 'export'],
  },
  CASHIER: {
    dashboard: ['read'],
    master_branches: [],
    master_users: [],
    master_units: [],
    master_raw_materials: [],
    master_menus: ['read'],
    master_suppliers: [],
    master_customers: ['read', 'create'],
    procurements: [],
    shipments: [],
    receiving: ['read', 'update'],
    inventory: ['read'],
    production: ['read', 'create'],
    bulk_orders: ['read', 'create', 'update'],
    pos: ['read', 'create'],
    reports: ['read'],
  },
};

export function canAccess(role: UserRole, resource: Resource, action: Action = 'read'): boolean {
  const allowedActions = PERMISSION_MATRIX[role]?.[resource];
  if (!allowedActions) return false;
  return allowedActions.includes(action);
}

export function canAccessBranch(user: Pick<User, 'role' | 'branchId'>, targetBranchId: string): boolean {
  if (user.role === 'OWNER' || user.role === 'ADMIN') {
    return true;
  }
  return user.branchId === targetBranchId;
}

export function canConfirmShipment(
  user: Pick<User, 'role' | 'branchId'>,
  shipmentToBranchId: string,
): boolean {
  if (user.role !== 'CASHIER') {
    return false;
  }
  return user.branchId === shipmentToBranchId;
}

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'CASHIER':
      return '/pos';
    case 'OWNER':
    case 'ADMIN':
    default:
      return '/dashboard';
  }
}
