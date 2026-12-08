import { describe, expect, it } from 'vitest';
import {
  canAccess,
  canAccessBranch,
  canConfirmShipment,
  getDefaultRouteForRole,
} from '@/lib/permissions';

describe('RBAC permissions & branch isolation', () => {
  it('enforces OWNER read-only audit and full report access', () => {
    expect(canAccess('OWNER', 'dashboard', 'read')).toBe(true);
    expect(canAccess('OWNER', 'master_raw_materials', 'read')).toBe(true);
    expect(canAccess('OWNER', 'master_raw_materials', 'create')).toBe(false);
    expect(canAccess('OWNER', 'procurements', 'read')).toBe(true);
    expect(canAccess('OWNER', 'procurements', 'create')).toBe(false);
    expect(canAccess('OWNER', 'reports', 'read')).toBe(true);
    expect(canAccess('OWNER', 'reports', 'export')).toBe(true);
  });

  it('enforces ADMIN full CRUD on master data, procurements, shipments, and read-only on receiving/pos', () => {
    expect(canAccess('ADMIN', 'master_branches', 'create')).toBe(true);
    expect(canAccess('ADMIN', 'master_menus', 'delete')).toBe(true);
    expect(canAccess('ADMIN', 'procurements', 'create')).toBe(true);
    expect(canAccess('ADMIN', 'shipments', 'create')).toBe(true);
    expect(canAccess('ADMIN', 'receiving', 'read')).toBe(true);
    expect(canAccess('ADMIN', 'receiving', 'update')).toBe(false);
    expect(canAccess('ADMIN', 'pos', 'read')).toBe(true);
    expect(canAccess('ADMIN', 'pos', 'create')).toBe(false);
  });

  it('enforces CASHIER restrictions and branch isolation', () => {
    expect(canAccess('CASHIER', 'procurements', 'read')).toBe(false);
    expect(canAccess('CASHIER', 'shipments', 'read')).toBe(false);
    expect(canAccess('CASHIER', 'master_branches', 'read')).toBe(false);
    expect(canAccess('CASHIER', 'master_menus', 'read')).toBe(true);
    expect(canAccess('CASHIER', 'master_menus', 'create')).toBe(false);
    expect(canAccess('CASHIER', 'master_customers', 'create')).toBe(true);
    expect(canAccess('CASHIER', 'receiving', 'update')).toBe(true);
    expect(canAccess('CASHIER', 'production', 'create')).toBe(true);
    expect(canAccess('CASHIER', 'bulk_orders', 'update')).toBe(true);
    expect(canAccess('CASHIER', 'pos', 'create')).toBe(true);

    const cashierA = { role: 'CASHIER' as const, branchId: 'br-ketintang' };
    const admin = { role: 'ADMIN' as const, branchId: 'br-pusat' };
    const owner = { role: 'OWNER' as const, branchId: 'br-pusat' };

    expect(canAccessBranch(cashierA, 'br-ketintang')).toBe(true);
    expect(canAccessBranch(cashierA, 'br-rungkut')).toBe(false);
    expect(canAccessBranch(admin, 'br-rungkut')).toBe(true);
    expect(canAccessBranch(owner, 'br-rungkut')).toBe(true);

    expect(canConfirmShipment(cashierA, 'br-ketintang')).toBe(true);
    expect(canConfirmShipment(cashierA, 'br-rungkut')).toBe(false);
    expect(canConfirmShipment(admin, 'br-ketintang')).toBe(false);
    expect(canConfirmShipment(owner, 'br-ketintang')).toBe(false);
  });

  it('returns proper default landing route per role', () => {
    expect(getDefaultRouteForRole('OWNER')).toBe('/dashboard');
    expect(getDefaultRouteForRole('ADMIN')).toBe('/dashboard');
    expect(getDefaultRouteForRole('CASHIER')).toBe('/pos');
  });
});
