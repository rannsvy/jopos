'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import { formatDateWIB, formatIDR } from '@/lib/formatters';
import type { Branch, Menu, SalesTransaction } from '@/types/domain';

export function ReceiptPreview({
  sale,
  branch,
  cashierName,
  menuMap,
}: {
  sale: SalesTransaction;
  branch?: Branch;
  cashierName: string;
  menuMap: Map<string, Menu>;
}) {
  return (
    <div className="space-y-4">
      <div
        data-testid="pos-receipt"
        className="receipt-print-area mx-auto max-w-[320px] rounded-xl border border-dashed border-[#C7BCB0] bg-white p-5 font-mono text-xs text-[#1C1917]"
      >
        <div className="border-b border-dashed border-[#C7BCB0] pb-3 text-center">
          <p className="text-sm font-bold tracking-tight uppercase">
            RM Pempek Dapur&apos;e Mamiku
          </p>
          <p className="mt-0.5 text-[11px] font-semibold">{branch?.name ?? sale.branchId}</p>
          {branch?.address && (
            <p className="mt-0.5 text-[10px] text-[#57534E]">{branch.address}</p>
          )}
        </div>

        <div className="space-y-1 border-b border-dashed border-[#C7BCB0] py-2.5 text-[11px]">
          <div className="flex justify-between">
            <span>No. Struk</span>
            <span className="font-semibold">{sale.receiptNo}</span>
          </div>
          <div className="flex justify-between">
            <span>Tanggal</span>
            <span>{formatDateWIB(sale.soldAt, true)}</span>
          </div>
          <div className="flex justify-between">
            <span>Kasir</span>
            <span>{cashierName}</span>
          </div>
          <div className="flex justify-between">
            <span>Metode</span>
            <span>
              {sale.paymentMethod} ({sale.paymentStatus})
            </span>
          </div>
        </div>

        <div className="space-y-2 border-b border-dashed border-[#C7BCB0] py-3">
          {sale.items.map((item) => (
            <div key={item.id}>
              <p className="font-semibold">{menuMap.get(item.menuId)?.name ?? item.menuId}</p>
              <div className="flex justify-between text-[11px] text-[#57534E]">
                <span>
                  {item.qty} &times; {formatIDR(item.unitPrice)}
                </span>
                <span className="font-semibold text-[#1C1917]">{formatIDR(item.subtotal)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1 pt-3 text-[11px]">
          <div className="flex justify-between text-sm font-bold">
            <span>TOTAL</span>
            <span>{formatIDR(sale.totalAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span>BAYAR</span>
            <span>{formatIDR(sale.amountPaid)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>KEMBALI</span>
            <span>{formatIDR(sale.changeAmount)}</span>
          </div>
        </div>

        <p className="mt-4 border-t border-dashed border-[#C7BCB0] pt-3 text-center text-[10px] text-[#57534E]">
          Terima kasih telah menikmati Pempek Dapur&apos;e Mamiku!
        </p>
      </div>

      <div className="no-print flex justify-center">
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Cetak Struk (58mm / 80mm)
        </Button>
      </div>
    </div>
  );
}
