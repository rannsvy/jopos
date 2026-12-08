'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { inventoryApi, masterDataApi } from '@/api';
import { Badge, Card, EmptyState, PageHeader, PaginationBar, Select } from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { formatDateWIB, formatQty } from '@/lib/formatters';
import type { StockItemType, StockMutationType } from '@/types/domain';

const PAGE_SIZE = 50;

export function MutationsPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';

  const [branchId, setBranchId] = useState(isCashier ? session.user.branchId : '');
  const [itemType, setItemType] = useState<StockItemType | ''>('');
  const [mutationType, setMutationType] = useState<StockMutationType | ''>('');
  const [page, setPage] = useState(1);

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: rawMaterials = [] } = useQuery({
    queryKey: ['master', 'raw-materials'],
    queryFn: () => masterDataApi.getRawMaterials(),
  });
  const { data: menus = [] } = useQuery({
    queryKey: ['master', 'menus'],
    queryFn: () => masterDataApi.getMenus(),
  });
  const { data: users = [] } = useQuery({
    queryKey: ['master', 'users'],
    queryFn: () => masterDataApi.getUsers(),
  });

  const { data: mutations = [] } = useQuery({
    queryKey: ['inventory', 'mutations', branchId, itemType, mutationType],
    queryFn: () =>
      inventoryApi.getStockMutations({
        branchId: branchId || undefined,
        itemType: itemType || undefined,
        mutationType: mutationType || undefined,
      }),
  });

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const materialMap = useMemo(() => new Map(rawMaterials.map((m) => [m.id, m])), [rawMaterials]);
  const menuMap = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return mutations.slice(start, start + PAGE_SIZE);
  }, [mutations, page]);

  return (
    <div>
      <PageHeader
        title="Riwayat Mutasi Stok (Audit Trail)"
        subtitle="Catatan kronologis immutable setiap pergerakan stok bahan baku dan menu di seluruh transaksi."
      />

      <Card className="mb-5 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            aria-label="Filter cabang mutasi"
            value={branchId}
            disabled={isCashier}
            onChange={(e) => {
              setBranchId(e.target.value);
              setPage(1);
            }}
          >
            {!isCashier && <option value="">Semua Cabang</option>}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter tipe item"
            value={itemType}
            onChange={(e) => {
              setItemType(e.target.value as StockItemType | '');
              setPage(1);
            }}
          >
            <option value="">Semua Tipe Item</option>
            <option value="RAW">Bahan Baku (RAW)</option>
            <option value="MENU">Menu Jadi (MENU)</option>
          </Select>

          <Select
            aria-label="Filter tipe mutasi"
            value={mutationType}
            onChange={(e) => {
              setMutationType(e.target.value as StockMutationType | '');
              setPage(1);
            }}
          >
            <option value="">Semua Jenis Mutasi</option>
            <option value="PROCUREMENT_IN">PROCUREMENT_IN (Pengadaan)</option>
            <option value="SHIPMENT_OUT">SHIPMENT_OUT (Kirim Pusat)</option>
            <option value="SHIPMENT_IN">SHIPMENT_IN (Terima Cabang)</option>
            <option value="PRODUCTION_OUT">PRODUCTION_OUT (Bahan Produksi)</option>
            <option value="PRODUCTION_IN">PRODUCTION_IN (Hasil Produksi)</option>
            <option value="SALE_OUT">SALE_OUT (Penjualan POS)</option>
            <option value="BULK_ORDER_OUT">BULK_ORDER_OUT (Partai Besar)</option>
          </Select>
        </div>
      </Card>

      {mutations.length === 0 ? (
        <EmptyState title="Belum ada mutasi stok" description="Tidak ada catatan mutasi sesuai filter." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Tipe Mutasi</th>
                  <th className="px-4 py-3 text-right">Delta</th>
                  <th className="px-4 py-3 text-right">Saldo Akhir</th>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Pelaku</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {paginated.map((m) => {
                  const itemName =
                    m.itemType === 'RAW'
                      ? materialMap.get(m.itemId)?.name ?? m.itemId
                      : menuMap.get(m.itemId)?.name ?? m.itemId;
                  const isPositive = m.qtyDelta > 0;
                  return (
                    <tr key={m.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="px-4 py-3 text-xs text-[#57534E]">
                        {formatDateWIB(m.createdAt, true)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        {branchMap.get(m.branchId)?.name ?? m.branchId}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1C1917]">{itemName}</p>
                        <span className="text-[11px] text-[#78716C]">{m.itemType}</span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={isPositive ? 'success' : 'warning'}>{m.mutationType}</Badge>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-xs font-bold tabular-nums ${
                          isPositive ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {formatQty(m.qtyDelta)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {formatQty(m.balanceAfter)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#57534E]">{m.refId}</td>
                      <td className="px-4 py-3 text-xs text-[#44403C]">
                        {userMap.get(m.createdBy)?.employeeName ?? m.createdBy}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            pageSize={PAGE_SIZE}
            total={mutations.length}
            onPageChange={setPage}
          />
        </Card>
      )}
    </div>
  );
}
