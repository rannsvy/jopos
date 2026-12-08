'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  PackageX,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { masterDataApi, reportApi } from '@/api';
import { Badge, Button, Card, EmptyState, PageHeader, Select } from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { formatDateWIB, formatIDR, formatQty } from '@/lib/formatters';

const BRANCH_COLORS = ['#9A3412', '#D97706', '#0F766E', '#4F46E5'];

export function DashboardPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';
  const [branchId, setBranchId] = useState(isCashier ? session.user.branchId : '');

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });

  const { data: summary } = useQuery({
    queryKey: ['reports', 'dashboard', branchId],
    queryFn: () => reportApi.getDashboardSummary(branchId || undefined),
  });

  const chartData = useMemo(() => {
    if (!summary) return { rows: [], seriesNames: [] as string[] };
    const dateMap = new Map<string, Record<string, string | number>>();
    const branchNames = new Set<string>();

    for (const point of summary.salesTrendByBranch) {
      branchNames.add(point.branchName);
      const label = formatDateWIB(point.date);
      const row = dateMap.get(point.date) ?? { date: label };
      row[point.branchName] = (Number(row[point.branchName]) || 0) + point.total;
      dateMap.set(point.date, row);
    }

    return {
      rows: Array.from(dateMap.values()),
      seriesNames: Array.from(branchNames),
    };
  }, [summary]);

  return (
    <div>
      <PageHeader
        title="Dashboard Operasional"
        subtitle="Ringkasan omzet penjualan, pesanan partai besar aktif, peringatan stok menipis, dan audit selisih bahan."
        actions={
          !isCashier && (
            <div className="w-60">
              <Select
                aria-label="Filter cabang dashboard"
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
          )
        }
      />

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#57534E]">Penjualan Hari Ini / Bulan Ini</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF2EC] text-[#9A3412]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-[#1C1917] tabular-nums">
            {formatIDR(summary?.todaySalesTotal ?? 0)}
          </p>
          <p className="mt-1 font-mono text-xs text-[#78716C] tabular-nums">
            Bulan ini: {formatIDR(summary?.monthSalesTotal ?? 0)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#57534E]">Pesanan Partai Besar Aktif</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <ClipboardList className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-[#1C1917] tabular-nums">
            {summary?.activeBulkOrdersCount ?? 0}
          </p>
          <Link
            href="/orders"
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
          >
            Lihat antrean pesanan <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#57534E]">Bahan Stok Menipis</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {summary?.lowStockCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Stok &le; ambang batas minimum</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#57534E]">Kejadian Selisih Bahan</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-700">
              <PackageX className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-[#1C1917] tabular-nums">
            {summary?.discrepancyCount ?? 0}
          </p>
          <Link
            href="/reports/discrepancy"
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
          >
            Audit Laporan Selisih <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>
      </div>

      {/* Charts + Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#1C1917]">
                Tren Penjualan per Cabang
              </h2>
              <p className="text-xs text-[#78716C]">
                Rekap penjualan retail lunas dan pesanan partai besar selesai.
              </p>
            </div>
            <Link href="/reports/sales">
              <Button size="sm" variant="secondary">
                Laporan Penjualan
              </Button>
            </Link>
          </div>

          {chartData.rows.length === 0 ? (
            <EmptyState
              title="Belum ada data tren penjualan"
              description="Transaksi penjualan lunas akan tampil pada grafik ini."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData.rows} margin={{ top: 8, right: 12, left: 12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE8DE" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#57534E' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#57534E' }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value: number) => formatIDR(value)}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E7E0D6',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {chartData.seriesNames.map((name, idx) => (
                    <Bar
                      key={name}
                      dataKey={name}
                      fill={BRANCH_COLORS[idx % BRANCH_COLORS.length]}
                      radius={[6, 6, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="flex flex-col overflow-hidden xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[#EFE8DE] px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#1C1917]">
                Peringatan Stok Menipis
              </h2>
              <p className="text-xs text-[#78716C]">Bahan baku perlu segera di-restock.</p>
            </div>
            <Badge tone={(summary?.lowStockCount ?? 0) > 0 ? 'danger' : 'success'}>
              {summary?.lowStockCount ?? 0} Item
            </Badge>
          </div>

          {(summary?.lowStockAlerts.length ?? 0) === 0 ? (
            <div className="p-5">
              <EmptyState
                title="Semua stok bahan baku aman"
                description="Tidak ada bahan baku di bawah ambang batas minimum."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-[11px] font-semibold text-[#57534E] uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Cabang &amp; Bahan</th>
                    <th className="px-4 py-2.5 text-right">Tersedia</th>
                    <th className="px-4 py-2.5 text-right">Batas Min</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DE]">
                  {summary!.lowStockAlerts.map((item) => (
                    <tr key={`${item.branchId}-${item.rawMaterialId}`}>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-[#1C1917]">{item.materialName}</p>
                        <p className="text-[11px] text-[#78716C]">{item.branchName}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-red-700 tabular-nums">
                        {formatQty(item.qtyOnHand, item.unitSymbol)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[#78716C] tabular-nums">
                        {formatQty(item.minStockThreshold, item.unitSymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
