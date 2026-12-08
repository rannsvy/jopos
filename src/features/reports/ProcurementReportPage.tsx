'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { masterDataApi, reportApi } from '@/api';
import { Button, Card, EmptyState, PageHeader, ReportFilterBar } from '@/components/ui/Primitives';
import { exportRowsToCSV, formatDateWIB, formatIDR, formatQty } from '@/lib/formatters';

export function ProcurementReportPage() {
  const [startDate, setStartDate] = useState('2026-12-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [branchId, setBranchId] = useState('');

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: report } = useQuery({
    queryKey: ['reports', 'procurement', startDate, endDate],
    queryFn: () =>
      reportApi.getProcurementReport({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
  });

  const handleExport = () => {
    if (!report) return;
    exportRowsToCSV(
      `laporan-pengadaan-${startDate}-${endDate}.csv`,
      ['No Faktur', 'Tanggal WIB', 'Pemasok', 'Jumlah Item', 'Total Biaya (IDR)', 'Catatan'],
      report.rows.map((r) => [
        r.invoiceNo,
        formatDateWIB(r.purchasedAt, true),
        r.supplierName,
        r.itemCount,
        r.totalCost,
        r.notes,
      ]),
    );
  };

  return (
    <div className="report-print-area">
      <PageHeader
        title="Laporan Pengadaan Bahan Baku"
        subtitle="Rekapitulasi pembelian bahan baku ke pemasok, total biaya, dan kuantitas per bahan."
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
        branches={branches.filter((b) => b.type === 'CENTRAL')}
        lockBranch={false}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onBranchChange={setBranchId}
      />

      {report && (
        <>
          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card className="p-4">
              <p className="text-xs text-[#57534E]">Total Biaya Pengadaan</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#9A3412] tabular-nums">
                {formatIDR(report.totalCost)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#57534E]">Total Transaksi Pembelian</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1C1917] tabular-nums">
                {report.totalProcurements} Faktur
              </p>
            </Card>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="border-b border-[#EFE8DE] px-4 py-3">
                <h2 className="font-display text-sm font-bold text-[#1C1917]">Rekap per Pemasok</h2>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] text-[#57534E] uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Pemasok</th>
                    <th className="px-4 py-2.5 text-right">Faktur</th>
                    <th className="px-4 py-2.5 text-right">Total Biaya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DE]">
                  {report.bySupplier.map((s) => (
                    <tr key={s.supplierId}>
                      <td className="px-4 py-2.5 font-semibold">{s.supplierName}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{s.procurementCount}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                        {formatIDR(s.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card className="overflow-hidden">
              <div className="border-b border-[#EFE8DE] px-4 py-3">
                <h2 className="font-display text-sm font-bold text-[#1C1917]">
                  Kuantitas per Bahan Baku
                </h2>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] text-[#57534E] uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Bahan Baku</th>
                    <th className="px-4 py-2.5 text-right">Total Qty</th>
                    <th className="px-4 py-2.5 text-right">Total Biaya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DE]">
                  {report.byMaterial.map((m) => (
                    <tr key={m.rawMaterialId}>
                      <td className="px-4 py-2.5 font-semibold">{m.materialName}</td>
                      <td className="px-4 py-2.5 text-right font-mono">
                        {formatQty(m.totalQty, m.unitSymbol)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                        {formatIDR(m.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>

          {report.rows.length === 0 ? (
            <EmptyState
              title="Tidak ada pembelian pada periode ini"
              description="Sesuaikan rentang tanggal filter."
            />
          ) : (
            <Card className="overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                  <tr>
                    <th className="px-4 py-3">No. Faktur</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Pemasok</th>
                    <th className="px-4 py-3 text-right">Total Biaya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DE]">
                  {report.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{r.invoiceNo}</td>
                      <td className="px-4 py-3 text-xs text-[#57534E]">
                        {formatDateWIB(r.purchasedAt, true)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{r.supplierName}</p>
                        {r.notes && <p className="text-xs text-[#78716C]">{r.notes}</p>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatIDR(r.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
