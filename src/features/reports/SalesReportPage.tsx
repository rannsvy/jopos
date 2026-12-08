'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { masterDataApi, reportApi } from '@/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ReportFilterBar,
} from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { exportRowsToCSV, formatDateWIB, formatIDR } from '@/lib/formatters';

export function SalesReportPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';

  const [startDate, setStartDate] = useState('2026-12-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [branchId, setBranchId] = useState(isCashier ? session.user.branchId : '');

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: report } = useQuery({
    queryKey: ['reports', 'sales', startDate, endDate, branchId],
    queryFn: () =>
      reportApi.getSalesReport({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        branchId: branchId || undefined,
      }),
  });

  const handleExport = () => {
    if (!report) return;
    exportRowsToCSV(
      `laporan-penjualan-${startDate}-${endDate}.csv`,
      ['No Referensi', 'Sumber', 'Cabang', 'Tanggal WIB', 'Metode Bayar', 'Status', 'Total (IDR)'],
      report.rows.map((r) => [
        r.refNo,
        r.source,
        r.branchName,
        formatDateWIB(r.date, true),
        r.paymentMethod,
        r.paymentStatus,
        r.totalAmount,
      ]),
    );
  };

  return (
    <div className="report-print-area">
      <PageHeader
        title="Laporan Penjualan"
        subtitle="Rekapitulasi penjualan retail (POS) dan pemesanan partai besar selesai per cabang & periode."
        actions={
          <>
            <Button variant="secondary" onClick={handleExport} disabled={!report?.rows.length}>
              <Download className="h-4 w-4" />
              Ekspor CSV
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Cetak Laporan
            </Button>
          </>
        }
      />

      <ReportFilterBar
        startDate={startDate}
        endDate={endDate}
        branchId={branchId}
        branches={branches}
        lockBranch={isCashier}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onBranchChange={setBranchId}
      />

      {report && (
        <>
          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-[#57534E]">Total Omzet (Lunas)</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#9A3412] tabular-nums">
                {formatIDR(report.totalRevenue)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#57534E]">Penjualan Retail POS</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1C1917] tabular-nums">
                {formatIDR(report.retailRevenue)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#57534E]">Partai Besar Selesai</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1C1917] tabular-nums">
                {formatIDR(report.bulkOrderRevenue)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#57534E]">Breakdown Metode (Lunas)</p>
              <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-[#44403C]">
                <p>CASH: {formatIDR(report.paymentBreakdown.CASH.total)}</p>
                <p>TRANSFER: {formatIDR(report.paymentBreakdown.TRANSFER.total)}</p>
                <p>QRIS: {formatIDR(report.paymentBreakdown.QRIS_MANUAL.total)}</p>
              </div>
            </Card>
          </div>

          {report.rows.length === 0 ? (
            <EmptyState
              title="Tidak ada transaksi pada periode ini"
              description="Ubah rentang tanggal atau filter cabang."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                    <tr>
                      <th className="px-4 py-3">No. Referensi</th>
                      <th className="px-4 py-3">Sumber</th>
                      <th className="px-4 py-3">Cabang</th>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Metode</th>
                      <th className="px-4 py-3 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]">
                    {report.rows.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold">{r.refNo}</td>
                        <td className="px-4 py-3">
                          <Badge tone={r.source === 'RETAIL' ? 'info' : 'cuko'}>
                            {r.source === 'RETAIL' ? 'Retail POS' : 'Partai Besar'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs">{r.branchName}</td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">
                          {formatDateWIB(r.date, true)}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono">
                          {r.paymentMethod} ({r.paymentStatus})
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                          {formatIDR(r.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
