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
import { exportRowsToCSV, formatDateWIB, formatQty } from '@/lib/formatters';

export function DiscrepancyReportPage() {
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
    queryKey: ['reports', 'discrepancy', startDate, endDate, branchId],
    queryFn: () =>
      reportApi.getDiscrepancyReport({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        branchId: branchId || undefined,
      }),
  });

  const handleExport = () => {
    if (!report) return;
    exportRowsToCSV(
      `laporan-selisih-bahan-${startDate}-${endDate}.csv`,
      [
        'No Surat Jalan',
        'Tanggal Kirim',
        'Cabang Tujuan',
        'Bahan Baku',
        'Qty Kirim',
        'Qty Terima',
        'Selisih',
        'Catatan Selisih',
        'Pengirim',
        'Penerima',
      ],
      report.rows.map((r) => [
        r.shipmentNo,
        formatDateWIB(r.sentAt, true),
        r.toBranchName,
        r.materialName,
        r.qtySent,
        r.qtyReceived,
        r.discrepancyQty,
        r.discrepancyNote,
        r.sentByName,
        r.receivedByName,
      ]),
    );
  };

  return (
    <div className="report-print-area">
      <PageHeader
        title="Laporan Selisih Bahan Baku"
        subtitle="Audit pengiriman Pusat ke Cabang berstatus DISCREPANCY (selisih positif = kurang di cabang, negatif = berlebih)."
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
        branches={branches.filter((b) => b.type === 'BRANCH')}
        lockBranch={isCashier}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onBranchChange={setBranchId}
      />

      {report && (
        <>
          {/* Branch Accuracy Summary */}
          {report.branchAccuracy.length > 0 && (
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {report.branchAccuracy.map((acc) => (
                <Card key={acc.branchId} className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-[#1C1917]">{acc.branchName}</p>
                    <Badge
                      tone={
                        acc.accuracyPercent === 100
                          ? 'success'
                          : acc.accuracyPercent >= 80
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      Akurasi {acc.accuracyPercent}%
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-[#57534E]">
                    Terkonfirmasi: <strong>{acc.totalConfirmedShipments}</strong> &middot; Sesuai:{' '}
                    <strong>{acc.exactMatchShipments}</strong> &middot; Selisih:{' '}
                    <strong className="text-red-700">{acc.discrepancyShipments}</strong>
                  </p>
                </Card>
              ))}
            </div>
          )}

          {report.rows.length === 0 ? (
            <EmptyState
              title="Tidak ada selisih bahan pada periode ini"
              description="Seluruh kiriman yang dikonfirmasi cocok 100% antara Pusat dan Cabang."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                    <tr>
                      <th className="px-4 py-3">Surat Jalan &amp; Tgl Kirim</th>
                      <th className="px-4 py-3">Cabang Tujuan</th>
                      <th className="px-4 py-3">Bahan Baku</th>
                      <th className="px-4 py-3 text-right">Kirim</th>
                      <th className="px-4 py-3 text-right">Terima</th>
                      <th className="px-4 py-3 text-right">Selisih</th>
                      <th className="px-4 py-3">Catatan &amp; Penanggung Jawab</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]">
                    {report.rows.map((row) => (
                      <tr key={`${row.shipmentId}-${row.rawMaterialId}`} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs font-semibold">{row.shipmentNo}</p>
                          <p className="text-[11px] text-[#78716C]">
                            {formatDateWIB(row.sentAt, true)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">{row.toBranchName}</td>
                        <td className="px-4 py-3 font-semibold text-[#1C1917]">
                          {row.materialName}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {formatQty(row.qtySent, row.unitSymbol)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {formatQty(row.qtyReceived, row.unitSymbol)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Badge tone={row.discrepancyQty > 0 ? 'danger' : 'warning'}>
                            {row.discrepancyQty > 0 ? '+' : ''}
                            {formatQty(row.discrepancyQty, row.unitSymbol)} (
                            {row.discrepancyQty > 0 ? 'Kurang' : 'Lebih'})
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-[#1C1917]">{row.discrepancyNote}</p>
                          <p className="mt-1 text-[11px] text-[#78716C]">
                            Pengirim: {row.sentByName} &middot; Penerima: {row.receivedByName}
                          </p>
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
