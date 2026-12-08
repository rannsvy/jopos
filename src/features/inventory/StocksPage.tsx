'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Boxes, UtensilsCrossed } from 'lucide-react';
import { inventoryApi, masterDataApi } from '@/api';
import { Badge, Button, Card, PageHeader, Select } from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { isLowStock } from '@/lib/calculations';
import { formatDateWIB, formatIDR, formatQty } from '@/lib/formatters';

export function StocksPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';

  const [activeTab, setActiveTab] = useState<'RAW' | 'MENU'>('RAW');
  const [branchId, setBranchId] = useState<string>(isCashier ? session.user.branchId : '');

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: rawMaterials = [] } = useQuery({
    queryKey: ['master', 'raw-materials'],
    queryFn: () => masterDataApi.getRawMaterials(),
  });
  const { data: units = [] } = useQuery({
    queryKey: ['master', 'units'],
    queryFn: () => masterDataApi.getUnits(),
  });
  const { data: menus = [] } = useQuery({
    queryKey: ['master', 'menus'],
    queryFn: () => masterDataApi.getMenus(),
  });

  const { data: rawStocks = [] } = useQuery({
    queryKey: ['inventory', 'raw-stocks', branchId],
    queryFn: () => inventoryApi.getRawStocks(branchId || undefined),
  });
  const { data: menuStocks = [] } = useQuery({
    queryKey: ['inventory', 'menu-stocks', branchId],
    queryFn: () => inventoryApi.getMenuStocks(branchId || undefined),
  });

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const materialMap = useMemo(() => new Map(rawMaterials.map((m) => [m.id, m])), [rawMaterials]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const menuMap = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);

  return (
    <div>
      <PageHeader
        title="Persediaan Stok Cabang"
        subtitle="Pantau posisi stok bahan baku dan menu jadi secara real-time di setiap cabang."
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-[#E7E0D6] bg-white p-1">
          <Button
            size="sm"
            variant={activeTab === 'RAW' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('RAW')}
          >
            <Boxes className="h-3.5 w-3.5" />
            Stok Bahan Baku
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'MENU' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('MENU')}
          >
            <UtensilsCrossed className="h-3.5 w-3.5" />
            Stok Menu Jadi
          </Button>
        </div>

        <div className="w-full sm:w-64">
          <Select
            aria-label="Filter cabang stok"
            value={branchId}
            disabled={isCashier}
            onChange={(e) => setBranchId(e.target.value)}
          >
            {!isCashier && <option value="">Semua Cabang</option>}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {activeTab === 'RAW' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Bahan Baku</th>
                  <th className="px-4 py-3 text-right">Stok Tersedia</th>
                  <th className="px-4 py-3 text-right">Min. Batas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Diperbarui</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {rawStocks.map((st) => {
                  const mat = materialMap.get(st.rawMaterialId);
                  const unit = mat ? unitMap.get(mat.unitId) : undefined;
                  const threshold = mat?.minStockThreshold ?? 0;
                  const low = isLowStock(st.qtyOnHand, threshold);
                  const critical = st.qtyOnHand <= threshold * 0.5;
                  return (
                    <tr key={st.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="px-4 py-3 text-xs font-semibold text-[#44403C]">
                        {branchMap.get(st.branchId)?.name ?? st.branchId}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{mat?.sku ?? '-'}</td>
                      <td className="px-4 py-3 font-semibold text-[#1C1917]">
                        {mat?.name ?? st.rawMaterialId}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatQty(st.qtyOnHand, unit?.symbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#78716C] tabular-nums">
                        {formatQty(threshold, unit?.symbol)}
                      </td>
                      <td className="px-4 py-3">
                        {low ? (
                          <Badge tone={critical ? 'danger' : 'warning'}>
                            <AlertTriangle className="h-3 w-3" />
                            {critical ? 'Kritis' : 'Stok Menipis'}
                          </Badge>
                        ) : (
                          <Badge tone="success">Aman</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#78716C]">
                        {formatDateWIB(st.updatedAt, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Nama Menu</th>
                  <th className="px-4 py-3">Harga Jual</th>
                  <th className="px-4 py-3 text-right">Stok Siap Jual</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {menuStocks.map((st) => {
                  const menu = menuMap.get(st.menuId);
                  return (
                    <tr key={st.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="px-4 py-3 text-xs font-semibold text-[#44403C]">
                        {branchMap.get(st.branchId)?.name ?? st.branchId}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{menu?.sku ?? '-'}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1C1917]">{menu?.name ?? st.menuId}</p>
                        <p className="text-xs text-[#78716C]">{menu?.category ?? ''}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {formatIDR(menu?.sellingPrice ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatQty(st.qtyOnHand, 'porsi')}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            st.qtyOnHand === 0 ? 'danger' : st.qtyOnHand <= 10 ? 'warning' : 'success'
                          }
                        >
                          {st.qtyOnHand === 0
                            ? 'Habis'
                            : st.qtyOnHand <= 10
                              ? 'Menipis'
                              : 'Tersedia'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
