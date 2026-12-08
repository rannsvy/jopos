'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, PackageCheck } from 'lucide-react';
import { masterDataApi, procurementApi } from '@/api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { calculateDiscrepancyQty } from '@/lib/calculations';
import { formatDateWIB, formatQty } from '@/lib/formatters';
import { canConfirmShipment } from '@/lib/permissions';
import type { Shipment } from '@/types/domain';

interface ConfirmRowState {
  shipmentItemId: string;
  rawMaterialId: string;
  qtySent: number;
  qtyReceived: string;
  discrepancyNote: string;
}

export function ReceivingPage() {
  const session = useAuthStore((s) => s.session!);
  const queryClient = useQueryClient();

  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [confirmRows, setConfirmRows] = useState<ConfirmRowState[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: shipments = [] } = useQuery({
    queryKey: ['shipments', 'receiving'],
    queryFn: () => procurementApi.getShipments(),
  });
  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: rawMaterials = [] } = useQuery({
    queryKey: ['master', 'raw-materials'],
    queryFn: () => masterDataApi.getRawMaterials(),
  });
  const { data: units = [] } = useQuery({
    queryKey: ['master', 'units'],
    queryFn: () => masterDataApi.getUnits(),
  });

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const materialMap = useMemo(() => new Map(rawMaterials.map((m) => [m.id, m])), [rawMaterials]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const confirmMutation = useMutation({
    mutationFn: () => {
      if (!selectedShipment) throw new Error('Pengiriman belum dipilih');
      const items = confirmRows.map((row) => {
        const qtyReceived = Number(row.qtyReceived);
        if (!Number.isFinite(qtyReceived) || qtyReceived < 0) {
          throw new Error('Qty diterima harus angka >= 0');
        }
        const diff = calculateDiscrepancyQty(row.qtySent, qtyReceived);
        if (diff !== 0 && !row.discrepancyNote.trim()) {
          throw new Error('Catatan keterangan selisih wajib diisi jika terdapat selisih bahan.');
        }
        return {
          shipmentItemId: row.shipmentItemId,
          qtyReceived,
          discrepancyNote: row.discrepancyNote.trim(),
        };
      });
      return procurementApi.confirmShipment(selectedShipment.id, { items });
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['shipments'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify(
        updated.status === 'DISCREPANCY'
          ? 'Penerimaan dicatat dengan SELISIH BAHAN & dilaporkan ke Pemilik'
          : 'Penerimaan bahan baku terkonfirmasi sesuai',
        updated.status === 'DISCREPANCY' ? 'warning' : 'success',
      );
      setSelectedShipment(null);
    },
    onError: (err) =>
      setFormError(err instanceof Error ? err.message : 'Gagal mengonfirmasi penerimaan'),
  });

  const openConfirmModal = (shipment: Shipment) => {
    setFormError(null);
    setSelectedShipment(shipment);
    setConfirmRows(
      shipment.items.map((item) => ({
        shipmentItemId: item.id,
        rawMaterialId: item.rawMaterialId,
        qtySent: item.qtySent,
        qtyReceived: String(item.qtySent),
        discrepancyNote: '',
      })),
    );
  };

  const pendingShipments = shipments.filter((s) => s.status === 'IN_TRANSIT');
  const historyShipments = shipments.filter((s) => s.status !== 'IN_TRANSIT');

  return (
    <div>
      <PageHeader
        title="Konfirmasi Penerimaan Bahan"
        subtitle="Verifikasi bahan baku kiriman dari Pusat. Selisih (Qty Kirim - Qty Terima) dihitung otomatis dan wajib diberi catatan."
      />

      {/* Pending IN_TRANSIT Section */}
      <section className="mb-8">
        <h2 className="mb-3 text-sm font-bold tracking-wider text-[#44403C] uppercase">
          Menunggu Konfirmasi ({pendingShipments.length})
        </h2>

        {pendingShipments.length === 0 ? (
          <EmptyState
            title="Tidak ada pengiriman dalam perjalanan"
            description="Semua kiriman bahan baku telah dikonfirmasi."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pendingShipments.map((shp) => {
              const allowed = canConfirmShipment(session.user, shp.toBranchId);
              return (
                <Card key={shp.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#9A3412]">{shp.shipmentNo}</p>
                      <h3 className="mt-0.5 text-base font-bold text-[#1C1917]">
                        Tujuan: {branchMap.get(shp.toBranchId)?.name ?? shp.toBranchId}
                      </h3>
                      <p className="text-xs text-[#78716C]">
                        Dikirim {formatDateWIB(shp.sentAt, true)}
                      </p>
                    </div>
                    <Badge tone="warning">IN TRANSIT</Badge>
                  </div>

                  <div className="mt-4 rounded-xl bg-[#FAF7F2] p-3">
                    <ul className="space-y-1.5 text-xs">
                      {shp.items.map((item) => {
                        const mat = materialMap.get(item.rawMaterialId);
                        const unit = mat ? unitMap.get(mat.unitId) : undefined;
                        return (
                          <li key={item.id} className="flex items-center justify-between">
                            <span className="font-medium text-[#1C1917]">
                              {mat?.name ?? item.rawMaterialId}
                            </span>
                            <span className="font-mono font-semibold">
                              {formatQty(item.qtySent, unit?.symbol)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {shp.notes && <p className="mt-3 text-xs text-[#57534E]">Catatan: {shp.notes}</p>}

                  <div className="mt-4 flex justify-end">
                    {allowed ? (
                      <Button onClick={() => openConfirmModal(shp)}>
                        <PackageCheck className="h-4 w-4" />
                        Konfirmasi Terima
                      </Button>
                    ) : (
                      <Badge tone="neutral">Hanya Kasir Cabang Tujuan</Badge>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Immutable History */}
      <section>
        <h2 className="mb-3 text-sm font-bold tracking-wider text-[#44403C] uppercase">
          Riwayat Penerimaan Final (Immutable)
        </h2>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">No. Surat Jalan</th>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">Waktu Terima</th>
                  <th className="px-4 py-3">Audit Item &amp; Selisih</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {historyShipments.map((shp) => (
                  <tr key={shp.id} className="align-top hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{shp.shipmentNo}</td>
                    <td className="px-4 py-3 font-medium">
                      {branchMap.get(shp.toBranchId)?.name ?? shp.toBranchId}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">
                      {formatDateWIB(shp.receivedAt, true)}
                    </td>
                    <td className="px-4 py-3">
                      <ul className="space-y-1 text-xs">
                        {shp.items.map((item) => {
                          const mat = materialMap.get(item.rawMaterialId);
                          const unit = mat ? unitMap.get(mat.unitId) : undefined;
                          const diff = item.discrepancyQty ?? 0;
                          return (
                            <li key={item.id}>
                              <span className="font-semibold">{mat?.name ?? item.rawMaterialId}</span>
                              {': '}
                              <span className="font-mono">
                                Kirim {formatQty(item.qtySent, unit?.symbol)} &rarr; Terima{' '}
                                {formatQty(item.qtyReceived ?? 0, unit?.symbol)}
                              </span>
                              {diff !== 0 && (
                                <span className="ml-1.5 font-semibold text-red-700">
                                  (Selisih {diff > 0 ? `+${diff}` : diff} {unit?.symbol} —{' '}
                                  {item.discrepancyNote})
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={shp.status === 'DISCREPANCY' ? 'danger' : 'success'}>
                        {shp.status === 'DISCREPANCY' ? 'DISCREPANCY' : 'RECEIVED'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <Modal
        open={Boolean(selectedShipment)}
        onClose={() => setSelectedShipment(null)}
        title={`Konfirmasi Terima — ${selectedShipment?.shipmentNo ?? ''}`}
        subtitle="Masukkan jumlah aktual diterima. Data tidak dapat diedit setelah dikonfirmasi."
        maxWidth="max-w-2xl"
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            confirmMutation.mutate();
          }}
          className="space-y-4"
        >
          {confirmRows.map((row, idx) => {
            const mat = materialMap.get(row.rawMaterialId);
            const unit = mat ? unitMap.get(mat.unitId) : undefined;
            const parsedReceived = Number(row.qtyReceived);
            const diff =
              Number.isFinite(parsedReceived) && parsedReceived >= 0
                ? calculateDiscrepancyQty(row.qtySent, parsedReceived)
                : 0;
            const hasDiff = diff !== 0;

            return (
              <div
                key={row.shipmentItemId}
                className={`rounded-xl border p-4 ${
                  hasDiff ? 'border-red-200 bg-red-50/40' : 'border-[#E7E0D6] bg-[#FAF7F2]/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#1C1917]">
                      {mat?.name ?? row.rawMaterialId}
                    </p>
                    <p className="font-mono text-xs text-[#57534E]">
                      Qty Dikirim Pusat: {formatQty(row.qtySent, unit?.symbol)}
                    </p>
                  </div>
                  {hasDiff ? (
                    <Badge tone="danger">
                      <AlertTriangle className="h-3 w-3" />
                      Selisih: {diff > 0 ? `+${diff}` : diff} {unit?.symbol} (
                      {diff > 0 ? 'Kurang' : 'Berlebih'})
                    </Badge>
                  ) : (
                    <Badge tone="success">
                      <CheckCircle2 className="h-3 w-3" />
                      Sesuai (Selisih 0)
                    </Badge>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field
                    label={`Qty Diterima Aktual (${unit?.symbol ?? ''})`}
                    htmlFor={`qty-rec-${row.shipmentItemId}`}
                    required
                  >
                    <Input
                      id={`qty-rec-${row.shipmentItemId}`}
                      type="number"
                      step="0.1"
                      min="0"
                      value={row.qtyReceived}
                      onChange={(e) => {
                        const val = e.target.value;
                        setConfirmRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, qtyReceived: val } : r)),
                        );
                      }}
                    />
                  </Field>
                  <Field
                    label="Catatan Keterangan Selisih"
                    htmlFor={`note-rec-${row.shipmentItemId}`}
                    required={hasDiff}
                    hint={hasDiff ? 'Wajib diisi karena qty diterima berbeda dari qty kirim.' : 'Opsional jika sesuai.'}
                  >
                    <Input
                      id={`note-rec-${row.shipmentItemId}`}
                      placeholder={hasDiff ? 'Jelaskan penyebab selisih...' : 'Opsional'}
                      value={row.discrepancyNote}
                      onChange={(e) => {
                        const val = e.target.value;
                        setConfirmRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, discrepancyNote: val } : r)),
                        );
                      }}
                    />
                  </Field>
                </div>
              </div>
            );
          })}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSelectedShipment(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={confirmMutation.isPending}>
              Konfirmasi &amp; Tambah Stok Cabang
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
