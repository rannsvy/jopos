'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard } from 'lucide-react';
import { masterDataApi, orderApi } from '@/api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { formatDateWIB, formatIDR } from '@/lib/formatters';
import {
  BULK_ORDER_STATUS_FLOW,
  BULK_ORDER_STATUS_LABELS,
  canTransitionBulkOrderStatus,
  getNextBulkOrderStatus,
} from '@/lib/orderStateMachine';
import { canAccess } from '@/lib/permissions';
import type { PaymentMethod } from '@/types/domain';

export function BulkOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.session!.user.role);
  const canUpdate = canAccess(role, 'bulk_orders', 'update');

  const [actionError, setActionError] = useState<string | null>(null);
  const [paidInput, setPaidInput] = useState('');
  const [payMethodInput, setPayMethodInput] = useState<PaymentMethod>('TRANSFER');

  const { data: order, isLoading } = useQuery({
    queryKey: ['orders', id],
    queryFn: () => orderApi.getBulkOrderById(id!),
    enabled: Boolean(id),
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['master', 'customers'],
    queryFn: () => masterDataApi.getCustomers(),
  });
  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: menus = [] } = useQuery({
    queryKey: ['master', 'menus'],
    queryFn: () => masterDataApi.getMenus(),
  });

  const customer = useMemo(
    () => customers.find((c) => c.id === order?.customerId),
    [customers, order],
  );
  const branch = useMemo(
    () => branches.find((b) => b.id === order?.branchId),
    [branches, order],
  );
  const menuMap = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);

  const paymentMutation = useMutation({
    mutationFn: (amount: number) =>
      orderApi.updateBulkOrderPayment(order!.id, {
        paidAmount: amount,
        paymentMethod: payMethodInput,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify('Pembayaran pesanan diperbarui', 'success');
      setActionError(null);
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Gagal memperbarui bayar'),
  });

  const advanceMutation = useMutation({
    mutationFn: () => {
      const next = getNextBulkOrderStatus(order!.status);
      if (!next) throw new Error('Pesanan sudah selesai.');
      return orderApi.advanceBulkOrderStatus(order!.id, next);
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify(
        `Status pesanan maju ke ${BULK_ORDER_STATUS_LABELS[updated.status]}`,
        'success',
      );
      setActionError(null);
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : 'Gagal mengubah status pesanan'),
  });

  if (isLoading || !order) {
    return <p className="text-sm text-[#57534E]">Memuat detail pesanan...</p>;
  }

  const nextStatus = getNextBulkOrderStatus(order.status);
  const transitionCheck = nextStatus
    ? canTransitionBulkOrderStatus(order.status, nextStatus, order.paymentStatus)
    : { allowed: false, reason: 'Pesanan telah selesai.' };

  const currentStepIdx = BULK_ORDER_STATUS_FLOW.indexOf(order.status);
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);

  return (
    <div>
      <PageHeader
        title={`Pesanan ${order.orderNo}`}
        subtitle={`Pelanggan: ${customer?.name ?? order.customerId} · Pengambilan ${formatDateWIB(order.pickupDate)}`}
        actions={
          <Button variant="secondary" onClick={() => router.push('/orders')}>
            <ArrowLeft className="h-4 w-4" />
            Daftar Pesanan
          </Button>
        }
      />

      {actionError && (
        <div className="mb-5">
          <AlertBanner tone="error" message={actionError} />
        </div>
      )}

      {/* Strict 4-Step Pipeline */}
      <Card className="mb-6 p-6">
        <p className="mb-4 text-xs font-bold tracking-wider text-[#57534E] uppercase">
          Alur Status Pesanan (State Machine Ketat)
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {BULK_ORDER_STATUS_FLOW.map((step, idx) => {
            const done = idx < currentStepIdx;
            const active = idx === currentStepIdx;
            return (
              <div
                key={step}
                className={`rounded-xl border p-3.5 ${
                  active
                    ? 'border-[#9A3412] bg-[#FEF2EC]'
                    : done
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-[#E7E0D6] bg-[#FAF7F2]/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-[#78716C]">
                    TAHAP {idx + 1}
                  </span>
                  {(done || (active && step === 'COMPLETED')) && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                </div>
                <p className="mt-1 font-semibold text-[#1C1917]">
                  {BULK_ORDER_STATUS_LABELS[step]}
                </p>
                <p className="font-mono text-[10px] text-[#78716C]">{step}</p>
              </div>
            );
          })}
        </div>

        {canUpdate && nextStatus && (
          <div className="mt-5 flex flex-col items-start justify-between gap-3 border-t border-[#EFE8DE] pt-4 sm:flex-row sm:items-center">
            <div className="text-xs text-[#57534E]">
              {!transitionCheck.allowed ? (
                <span className="font-semibold text-red-700">{transitionCheck.reason}</span>
              ) : nextStatus === 'COMPLETED' ? (
                <span>
                  Menyelesaikan pesanan akan otomatis mengurangi stok menu di{' '}
                  <strong>{branch?.name ?? order.branchId}</strong> (BULK_ORDER_OUT).
                </span>
              ) : (
                <span>
                  Lanjutkan pesanan ke tahap berikutnya:{' '}
                  <strong>{BULK_ORDER_STATUS_LABELS[nextStatus]}</strong>.
                </span>
              )}
            </div>
            <Button
              disabled={!transitionCheck.allowed || advanceMutation.isPending}
              onClick={() => advanceMutation.mutate()}
            >
              Maju ke {BULK_ORDER_STATUS_LABELS[nextStatus]}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Items */}
        <Card className="overflow-hidden lg:col-span-7">
          <div className="border-b border-[#EFE8DE] px-5 py-4">
            <h2 className="font-display text-base font-bold text-[#1C1917]">Rincian Menu</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
              <tr>
                <th className="px-4 py-3">Menu</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Harga</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DE]">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-[#1C1917]">
                    {menuMap.get(item.menuId)?.name ?? item.menuId}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{item.qty}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {formatIDR(item.unitPrice)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                    {formatIDR(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-[#E7E0D6] bg-[#FAF7F2]">
              <tr>
                <td colSpan={3} className="px-4 py-3 text-right text-xs font-bold uppercase">
                  Total Pesanan
                </td>
                <td className="px-4 py-3 text-right font-mono text-base font-bold text-[#9A3412] tabular-nums">
                  {formatIDR(order.totalAmount)}
                </td>
              </tr>
            </tfoot>
          </table>
          {order.notes && (
            <div className="border-t border-[#EFE8DE] px-5 py-3 text-xs text-[#57534E]">
              <strong>Catatan:</strong> {order.notes}
            </div>
          )}
        </Card>

        {/* Payment Settlement Card */}
        <Card className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#1C1917]">Pembayaran</h2>
            <Badge
              tone={
                order.paymentStatus === 'PAID'
                  ? 'success'
                  : order.paymentStatus === 'PARTIAL'
                    ? 'warning'
                    : 'danger'
              }
            >
              {order.paymentStatus}
            </Badge>
          </div>

          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#57534E]">Total Tagihan</dt>
              <dd className="font-mono font-semibold tabular-nums">
                {formatIDR(order.totalAmount)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#57534E]">Sudah Dibayar</dt>
              <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                {formatIDR(order.paidAmount)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#EFE8DE] pt-2">
              <dt className="font-semibold text-[#1C1917]">Sisa Tagihan</dt>
              <dd className="font-mono font-bold text-[#9A3412] tabular-nums">
                {formatIDR(remaining)}
              </dd>
            </div>
            <div className="flex justify-between text-xs text-[#78716C]">
              <dt>Metode Bayar</dt>
              <dd className="font-mono">{order.paymentMethod}</dd>
            </div>
          </dl>

          {canUpdate && order.status !== 'COMPLETED' && remaining > 0 && (
            <div className="mt-5 space-y-3 border-t border-[#EFE8DE] pt-4">
              <p className="text-xs font-bold tracking-wider text-[#44403C] uppercase">
                Catat Pelunasan / Tambah Bayar
              </p>
              <Field label="Metode Pembayaran" htmlFor="settle-method">
                <Select
                  id="settle-method"
                  value={payMethodInput}
                  onChange={(e) => setPayMethodInput(e.target.value as PaymentMethod)}
                >
                  <option value="CASH">Tunai (CASH)</option>
                  <option value="TRANSFER">Transfer Bank</option>
                  <option value="QRIS_MANUAL">QRIS Manual</option>
                </Select>
              </Field>
              <Field label="Total Nominal Terbayar (Kumulatif)" htmlFor="settle-amount">
                <Input
                  id="settle-amount"
                  type="number"
                  min={order.paidAmount}
                  max={order.totalAmount}
                  placeholder={String(order.totalAmount)}
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                />
              </Field>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => paymentMutation.mutate(order.totalAmount)}
                  disabled={paymentMutation.isPending}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Lunasi Penuh ({formatIDR(order.totalAmount)})
                </Button>
                <Button
                  size="sm"
                  disabled={!paidInput || paymentMutation.isPending}
                  onClick={() => paymentMutation.mutate(Number(paidInput))}
                >
                  Simpan
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
