'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  Building2,
  ChefHat,
  ClipboardList,
  Factory,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu as MenuIcon,
  PackageCheck,
  PackagePlus,
  Receipt,
  Scale,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { canAccess, type Resource } from '@/lib/permissions';

interface NavItem {
  label: string;
  to: string;
  resource: Resource;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Ringkasan',
    items: [
      { label: 'Dashboard', to: '/dashboard', resource: 'dashboard', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Transaksi & Kasir',
    items: [
      { label: 'Kasir (POS)', to: '/pos', resource: 'pos', icon: ShoppingCart },
      { label: 'Riwayat Penjualan', to: '/sales/history', resource: 'pos', icon: Receipt },
      { label: 'Pesanan Partai Besar', to: '/orders', resource: 'bulk_orders', icon: ClipboardList },
    ],
  },
  {
    title: 'Pengadaan & Distribusi',
    items: [
      { label: 'Pembelian Bahan', to: '/procurement/purchases', resource: 'procurements', icon: PackagePlus },
      { label: 'Kirim ke Cabang', to: '/procurement/shipments', resource: 'shipments', icon: Truck },
      { label: 'Konfirmasi Terima', to: '/procurement/receiving', resource: 'receiving', icon: PackageCheck },
    ],
  },
  {
    title: 'Persediaan & Dapur',
    items: [
      { label: 'Stok Cabang', to: '/inventory/stocks', resource: 'inventory', icon: Boxes },
      { label: 'Produksi Menu', to: '/inventory/production', resource: 'production', icon: Factory },
      { label: 'Riwayat Mutasi', to: '/inventory/mutations', resource: 'inventory', icon: History },
    ],
  },
  {
    title: 'Master Data',
    items: [
      { label: 'Cabang', to: '/master/branches', resource: 'master_branches', icon: Building2 },
      { label: 'Pegawai & Akun', to: '/master/users', resource: 'master_users', icon: Users },
      { label: 'Satuan', to: '/master/units', resource: 'master_units', icon: Scale },
      { label: 'Bahan Baku', to: '/master/raw-materials', resource: 'master_raw_materials', icon: ShoppingBag },
      { label: 'Menu & Resep', to: '/master/menus', resource: 'master_menus', icon: UtensilsCrossed },
      { label: 'Pemasok', to: '/master/suppliers', resource: 'master_suppliers', icon: Truck },
      { label: 'Pelanggan', to: '/master/customers', resource: 'master_customers', icon: Users },
    ],
  },
  {
    title: 'Laporan',
    items: [
      { label: 'Lap. Penjualan', to: '/reports/sales', resource: 'reports', icon: BarChart3 },
      { label: 'Lap. Pengadaan', to: '/reports/procurement', resource: 'reports', icon: FileSpreadsheet },
      { label: 'Lap. Stok', to: '/reports/stock', resource: 'reports', icon: Boxes },
      { label: 'Lap. Selisih Bahan', to: '/reports/discrepancy', resource: 'reports', icon: PackageCheck },
    ],
  },
];

const ROLE_LABELS = {
  OWNER: 'Pemilik',
  ADMIN: 'Admin Pusat',
  CASHIER: 'Kasir Cabang',
} as const;

export function BranchBadge() {
  const session = useAuthStore((s) => s.session);
  if (!session) return null;

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E0D6] bg-white px-3 py-1.5 text-xs shadow-2xs">
      <MapPin className="h-3.5 w-3.5 text-[#9A3412]" />
      <span className="font-semibold text-[#1C1917]">{session.branch.name}</span>
      <Badge tone={session.branch.type === 'CENTRAL' ? 'cuko' : 'info'}>
        {session.branch.code}
      </Badge>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!session) return null;

  const role = session.user.role;

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const renderNav = () => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Menu Utama">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => canAccess(role, item.resource, 'read'));
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.14em] text-[#A8A29E] uppercase">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.to ||
                  (item.to !== '/dashboard' && pathname.startsWith(`${item.to}/`));
                return (
                  <li key={item.to}>
                    <Link
                      href={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`pressable flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#9A3412] text-white shadow-xs'
                          : 'text-[#44403C] hover:bg-[#EFE8DE] hover:text-[#1C1917]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF7F2]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-[#E7E0D6] bg-[#F5EFE6]/75 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#E7E0D6] px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#9A3412] text-white shadow-xs">
            <ChefHat className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display truncate text-lg leading-none font-bold text-[#1C1917]">
              JoPOS
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#78716C]">Dapur&apos;e Mamiku</p>
          </div>
        </div>
        {renderNav()}
        <div className="border-t border-[#E7E0D6] p-3">
          <div className="rounded-xl bg-white p-3 shadow-2xs">
            <p className="truncate text-xs font-semibold text-[#1C1917]">
              {session.user.employeeName}
            </p>
            <p className="mt-0.5 text-[11px] text-[#78716C]">
              {ROLE_LABELS[role]} &middot; @{session.user.username}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="mt-2.5 w-full justify-start text-red-700 hover:bg-red-50 hover:text-red-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile/Tablet Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1C1917]/40 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 flex w-72 max-w-[82vw] flex-col bg-[#FAF7F2] shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[#E7E0D6] px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#9A3412] text-white">
                  <ChefHat className="h-4 w-4" />
                </div>
                <span className="font-display text-lg font-bold text-[#1C1917]">JoPOS</span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Tutup menu"
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200/70"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav()}
            <div className="border-t border-[#E7E0D6] p-4">
              <Button variant="danger" size="sm" onClick={handleLogout} className="w-full">
                <LogOut className="h-3.5 w-3.5" />
                Keluar ({session.user.username})
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print glass-bar sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E7E0D6]/80 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka navigasi"
              className="rounded-xl p-2 text-[#44403C] hover:bg-[#EFE8DE] lg:hidden"
            >
              <MenuIcon className="h-5 w-5" />
            </button>
            <BranchBadge />
          </div>
          <div className="flex items-center gap-2.5">
            <Badge tone="neutral">{ROLE_LABELS[role]}</Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="hidden sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
