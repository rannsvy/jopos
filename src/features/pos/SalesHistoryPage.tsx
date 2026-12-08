'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { masterDataApi, posApi } from '@/api';
import { Badge, Button, Card, EmptyState, Modal, PageHeader, Select } from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { formatDateWIB, formatIDR } from '@/lib/formatters';
import type { SalesTransaction } from '@/types/domain';
import { ReceiptPreview } from './ReceiptPreview';

export function SalesHistoryPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';

  const [branchId, setBranchId] = useState(isCashier ? session.user.branchId : '');
  const [selectedSale, setSelectedSale] = useState<SalesTransaction | null>(null);

  const { data: sales = [] } = useQuery({
    queryKey: ['pos', 'sales', branchId],
    queryFn: () => posApi.getSales(branchId || undefined),
  });
  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: menus = [] } = useQuery({
    queryKey: ['master', 'menus'],
    queryFn: () => masterDataApi.getMenus(),
  });
  const { data: users = [] } = useQuery({
    queryKey: ['master', 'users'],
    queryFn: () => masterDataApi.getUsers(),
  });

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const menuMap = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  return (
    <div>
      <PageHeader
        title="Riwayat Penjualan Retail"
        subtitle="Daftar transaksi kasir beserta opsi cetak ulang struk."
      />

      {!isCashier && (
        <div className="mb-4 max-w-xs">
          <Select
            aria-label="Filter cabang penjualan"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            <option value="">Semua Cabang</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {sales.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi penjualan"
          description="Transaksi kasir POS yang sudah disimpan akan tampil di sini."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">No. Struk</th>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Cabang &amp; Kasir</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Struk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{sale.receiptNo}</td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">
                      {formatDateWIB(sale.soldAt, true)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-[#1C1917]">
                        {branchMap.get(sale.branchId)?.name ?? sale.branchId}
                      </p>
                      <p className="text-[#78716C]">
                        Kasir: {userMap.get(sale.cashierId)?.employeeName ?? sale.cashierId}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={sale.paymentStatus === 'PAID' ? 'success' : 'danger'}>
                        {sale.paymentMethod} &middot; {sale.paymentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#9A3412] tabular-nums">
                      {formatIDR(sale.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setSelectedSale(sale)}>
                        <Printer className="h-3.5 w-3.5" />
                        Cetak Ulang
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(selectedSale)}
        onClose={() => setSelectedSale(null)}
        title={`Cetak Ulang Struk — ${selectedSale?.receiptNo ?? ''}`}
      >
        {selectedSale && (
          <ReceiptPreview
            sale={selectedSale}
            branch={branchMap.get(selectedSale.branchId)}
            cashierName={userMap.get(selectedSale.cashierId)?.employeeName ?? selectedSale.cashierId}
            menuMap={menuMap}
          />
        )}
      </Modal>
    </div>
  );
}
