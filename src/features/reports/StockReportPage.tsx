'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { masterDataApi, reportApi } from '@/api';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  ReportFilterBar,
} from '@/components/ui/Primitives';
import { useAuthStore } from '@/features/auth/authStore';
import { exportRowsToCSV, formatIDR, formatQty } from '@/lib/formatters';

export function StockReportPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';
  const [branchId, setBranchId] = useState(isCashier ? session.user.branchId : '');

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: report } = useQuery({
    queryKey: ['reports', 'stock', branchId],
    queryFn: () => reportApi.getStockReport({ branchId: branchId || undefined }),
  });

  const handleExport = () => {
    if (!report) return;
    exportRowsToCSV(
      `laporan-stok-${branchId || 'semua-cabang'}.csv`,
      ['Jenis', 'Cabang', 'SKU', 'Nama Item', 'Qty Tersedia', 'Min Batas / Harga', 'Status'],
      [
        ...report.rawStocks.map((r) => [
          'BAHAN BAKU',
          r.branchName,
          r.sku,
          r.materialName,
          `${r.qtyOnHand} ${r.unitSymbol}`,
          `${r.minStockThreshold} ${r.unitSymbol}`,
          r.isLowStock ? 'MENIPIS' : 'AMAN',
        ]),
        ...report.menuStocks.map((m) => [
          'MENU JADI',
          m.branchName,
          m.sku,
          m.menuName,
          `${m.qtyOnHand} porsi`,
          m.sellingPrice,
          m.qtyOnHand === 0 ? 'HABIS' : 'TERSEDIA',
        ]),
      ],
    );
  };

  return (
    <div className="report-print-area">
      <PageHeader
        title="Laporan Posisi Stok"
        subtitle="Snapshot stok akhir bahan baku dan menu jadi per cabang beserta status aman atau menipis."
        actions={
          <>
            <Button variant="secondary" onClick={handleExport} disabled={!report}>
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
        startDate=""
        endDate=""
        branchId={branchId}
        branches={branches}
        lockBranch={isCashier}
        onStartDateChange={() => undefined}
        onEndDateChange={() => undefined}
        onBranchChange={setBranchId}
        hideDateRange
      />

      {report && (
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="border-b border-[#EFE8DE] px-5 py-3.5">
              <h2 className="font-display text-base font-bold text-[#1C1917]">
                Stok Akhir Bahan Baku
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                  <tr>
                    <th className="px-4 py-3">Cabang</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Bahan Baku</th>
                    <th className="px-4 py-3 text-right">Stok Akhir</th>
                    <th className="px-4 py-3 text-right">Min. Batas</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DE]">
                  {report.rawStocks.map((r) => (
                    <tr key={`${r.branchId}-${r.rawMaterialId}`}>
                      <td className="px-4 py-3 text-xs">{r.branchName}</td>
                      <td className="px-4 py-3 font-mono text-xs">{r.sku}</td>
                      <td className="px-4 py-3 font-semibold">{r.materialName}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatQty(r.qtyOnHand, r.unitSymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#78716C] tabular-nums">
                        {formatQty(r.minStockThreshold, r.unitSymbol)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={r.isLowStock ? 'danger' : 'success'}>
                          {r.isLowStock ? 'Menipis' : 'Aman'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-[#EFE8DE] px-5 py-3.5">
              <h2 className="font-display text-base font-bold text-[#1C1917]">
                Stok Akhir Menu Jadi
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                  <tr>
                    <th className="px-4 py-3">Cabang</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Menu</th>
                    <th className="px-4 py-3 text-right">Harga Jual</th>
                    <th className="px-4 py-3 text-right">Stok Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DE]">
                  {report.menuStocks.map((m) => (
                    <tr key={`${m.branchId}-${m.menuId}`}>
                      <td className="px-4 py-3 text-xs">{m.branchName}</td>
                      <td className="px-4 py-3 font-mono text-xs">{m.sku}</td>
                      <td className="px-4 py-3 font-semibold">{m.menuName}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {formatIDR(m.sellingPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatQty(m.qtyOnHand, 'porsi')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
