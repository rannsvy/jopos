'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { masterDataApi, orderApi } from '@/api';
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select } from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { formatDateWIB, formatIDR } from '@/lib/formatters';
import { BULK_ORDER_STATUS_LABELS } from '@/lib/orderStateMachine';
import { canAccess } from '@/lib/permissions';
import type { BulkOrderStatus, PaymentStatus } from '@/types/domain';

const STATUS_TONE: Record<BulkOrderStatus, 'info' | 'warning' | 'cuko' | 'success'> = {
  RECEIVED: 'info',
  PROCESSING: 'warning',
  READY: 'cuko',
  COMPLETED: 'success',
};

const PAY_TONE: Record<PaymentStatus, 'danger' | 'warning' | 'success'> = {
  UNPAID: 'danger',
  PARTIAL: 'warning',
  PAID: 'success',
};

export function BulkOrdersListPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';
  const canCreate = canAccess(session.user.role, 'bulk_orders', 'create');

  const [status, setStatus] = useState<BulkOrderStatus | 'ALL'>('ALL');
  const [customerSearch, setCustomerSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [branchId, setBranchId] = useState(isCashier ? session.user.branchId : '');

  const { data: orders = [] } = useQuery({
    queryKey: ['orders', status, customerSearch, startDate, endDate, branchId],
    queryFn: () =>
      orderApi.getBulkOrders({
        status,
        customerSearch: customerSearch || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        branchId: branchId || undefined,
      }),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['master', 'customers'],
    queryFn: () => masterDataApi.getCustomers(),
  });
  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  return (
    <div>
      <PageHeader
        title="Pemesanan Partai Besar"
        subtitle="Kelola pesanan katering & acara besar dengan alur status ketat (Diterima -> Diproses -> Siap -> Selesai)."
        actions={
          canCreate && (
            <Link href="/orders/new">
              <Button>
                <Plus className="h-4 w-4" />
                Buat Pesanan Baru
              </Button>
            </Link>
          )
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
            <Input
              placeholder="Cari nama pelanggan atau no. pesanan..."
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter status pesanan"
            value={status}
            onChange={(e) => setStatus(e.target.value as BulkOrderStatus | 'ALL')}
          >
            <option value="ALL">Semua Status</option>
            <option value="RECEIVED">Diterima (RECEIVED)</option>
            <option value="PROCESSING">Diproses (PROCESSING)</option>
            <option value="READY">Siap Diambil (READY)</option>
            <option value="COMPLETED">Selesai (COMPLETED)</option>
          </Select>
          <Input
            type="date"
            aria-label="Tanggal ambil mulai"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            type="date"
            aria-label="Tanggal ambil akhir"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        {!isCashier && (
          <div className="mt-3 sm:max-w-xs">
            <Select
              aria-label="Filter cabang pesanan"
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
      </Card>

      {orders.length === 0 ? (
        <EmptyState
          title="Belum ada pesanan partai besar"
          description="Buat pesanan baru atau sesuaikan filter pencarian."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">No. Pesanan</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">Tgl Ambil</th>
                  <th className="px-4 py-3 text-right">Total / Terbayar</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{ord.orderNo}</td>
                    <td className="px-4 py-3 font-semibold text-[#1C1917]">
                      {customerMap.get(ord.customerId)?.name ?? ord.customerId}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">
                      {branchMap.get(ord.branchId)?.name ?? ord.branchId}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {formatDateWIB(ord.pickupDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      <p className="font-bold text-[#1C1917]">{formatIDR(ord.totalAmount)}</p>
                      <p className="text-[#78716C]">Bayar: {formatIDR(ord.paidAmount)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={PAY_TONE[ord.paymentStatus]}>{ord.paymentStatus}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[ord.status]}>
                        {BULK_ORDER_STATUS_LABELS[ord.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/orders/${ord.id}`}>
                        <Button size="sm" variant="secondary">
                          Kelola
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
