'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Send, Trash2 } from 'lucide-react';
import { inventoryApi, masterDataApi, procurementApi } from '@/api';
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
  Select,
  Textarea,
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { formatDateWIB, formatQty } from '@/lib/formatters';
import { canAccess } from '@/lib/permissions';
import type { ShipmentStatus } from '@/types/domain';

const shipmentSchema = z.object({
  toBranchId: z.string().min(1, 'Cabang tujuan wajib dipilih'),
  notes: z.string(),
  items: z
    .array(
      z.object({
        rawMaterialId: z.string().min(1, 'Pilih bahan baku'),
        qtySent: z.coerce.number().positive('Qty kirim harus > 0'),
      }),
    )
    .min(1, 'Minimal 1 item bahan dikirim'),
});

type ShipmentFormValues = z.infer<typeof shipmentSchema>;

const SHIPMENT_STATUS_META: Record<
  ShipmentStatus,
  { label: string; tone: 'warning' | 'success' | 'danger' }
> = {
  IN_TRANSIT: { label: 'Dikirim (In Transit)', tone: 'warning' },
  RECEIVED: { label: 'Diterima Sesuai', tone: 'success' },
  DISCREPANCY: { label: 'Selisih Bahan', tone: 'danger' },
};

export function ShipmentsPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'shipments', 'create');
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<ShipmentStatus | 'ALL'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: shipments = [] } = useQuery({
    queryKey: ['shipments', statusFilter],
    queryFn: () => procurementApi.getShipments({ status: statusFilter }),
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

  const centralBranch = useMemo(
    () => branches.find((b) => b.type === 'CENTRAL' && b.isActive),
    [branches],
  );
  const targetBranches = useMemo(
    () => branches.filter((b) => b.type === 'BRANCH' && b.isActive),
    [branches],
  );

  const { data: centralStocks = [] } = useQuery({
    queryKey: ['inventory', 'raw-stocks', centralBranch?.id],
    queryFn: () => inventoryApi.getRawStocks(centralBranch?.id),
    enabled: Boolean(centralBranch?.id),
  });

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const materialMap = useMemo(() => new Map(rawMaterials.map((m) => [m.id, m])), [rawMaterials]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const centralStockMap = useMemo(
    () => new Map(centralStocks.map((s) => [s.rawMaterialId, s.qtyOnHand])),
    [centralStocks],
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: { toBranchId: '', notes: '', items: [{ rawMaterialId: '', qtySent: 1 }] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const createMutation = useMutation({
    mutationFn: (values: ShipmentFormValues) => procurementApi.createShipment(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shipments'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify('Surat pengiriman dibuat, stok Pusat telah dikurangi', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal membuat pengiriman'),
  });

  const openModal = () => {
    setFormError(null);
    reset({
      toBranchId: targetBranches[0]?.id ?? '',
      notes: '',
      items: [{ rawMaterialId: rawMaterials.find((m) => m.isActive)?.id ?? '', qtySent: 5 }],
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Pengiriman Bahan ke Cabang"
        subtitle="Distribusi bahan baku dari Pusat ke cabang tujuan. Stok Pusat otomatis berkurang saat status IN_TRANSIT."
        actions={
          canCreate && (
            <Button onClick={openModal}>
              <Send className="h-4 w-4" />
              Buat Surat Pengiriman
            </Button>
          )
        }
      />

      <div className="mb-4 flex items-center gap-2">
        {(['ALL', 'IN_TRANSIT', 'RECEIVED', 'DISCREPANCY'] as const).map((status) => (
          <Button
            key={status}
            size="sm"
            variant={statusFilter === status ? 'primary' : 'secondary'}
            onClick={() => setStatusFilter(status)}
          >
            {status === 'ALL' ? 'Semua' : SHIPMENT_STATUS_META[status].label}
          </Button>
        ))}
      </div>

      {shipments.length === 0 ? (
        <EmptyState
          title="Belum ada surat pengiriman"
          description="Buat surat pengiriman baru dari Pusat ke cabang."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">No. Surat Jalan</th>
                  <th className="px-4 py-3">Cabang Tujuan</th>
                  <th className="px-4 py-3">Waktu Kirim</th>
                  <th className="px-4 py-3">Rincian Bahan</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {shipments.map((shp) => {
                  const meta = SHIPMENT_STATUS_META[shp.status];
                  return (
                    <tr key={shp.id} className="align-top hover:bg-[#FAF7F2]/60">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        {shp.shipmentNo}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1C1917]">
                          {branchMap.get(shp.toBranchId)?.name ?? shp.toBranchId}
                        </p>
                        {shp.notes && <p className="text-xs text-[#78716C]">{shp.notes}</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#57534E]">
                        <p>{formatDateWIB(shp.sentAt, true)}</p>
                        {shp.receivedAt && (
                          <p className="mt-0.5 text-[11px] text-emerald-700">
                            Diterima: {formatDateWIB(shp.receivedAt, true)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <ul className="space-y-1 text-xs">
                          {shp.items.map((item) => {
                            const mat = materialMap.get(item.rawMaterialId);
                            const unit = mat ? unitMap.get(mat.unitId) : undefined;
                            return (
                              <li key={item.id} className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-[#1C1917]">
                                  {mat?.name ?? item.rawMaterialId}:
                                </span>
                                <span className="font-mono">
                                  Kirim {formatQty(item.qtySent, unit?.symbol)}
                                </span>
                                {item.qtyReceived !== null && (
                                  <span className="font-mono text-[#57534E]">
                                    / Terima {formatQty(item.qtyReceived, unit?.symbol)}
                                  </span>
                                )}
                                {item.discrepancyQty !== null && item.discrepancyQty !== 0 && (
                                  <Badge tone="danger">
                                    Selisih {item.discrepancyQty > 0 ? '+' : ''}
                                    {formatQty(item.discrepancyQty, unit?.symbol)}
                                  </Badge>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Buat Surat Pengiriman Bahan"
        subtitle="Stok Pusat divalidasi sebelum dikirim dan langsung berkurang secara atomik."
        maxWidth="max-w-2xl"
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <Field
            label="Cabang Tujuan"
            htmlFor="shp-branch"
            error={errors.toBranchId?.message}
            required
          >
            <Select id="shp-branch" {...register('toBranchId')}>
              {targetBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </Select>
          </Field>

          <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF7F2]/80 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-[#44403C] uppercase">
                Bahan yang Dikirim (Stok Pusat Tersedia)
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  append({
                    rawMaterialId: rawMaterials.find((m) => m.isActive)?.id ?? '',
                    qtySent: 1,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Bahan
              </Button>
            </div>
            <div className="space-y-2.5">
              {fields.map((field, idx) => (
                <div key={field.id} className="grid grid-cols-12 items-center gap-2">
                  <div className="col-span-8">
                    <Select
                      aria-label={`Bahan baris ${idx + 1}`}
                      {...register(`items.${idx}.rawMaterialId`)}
                    >
                      {rawMaterials
                        .filter((m) => m.isActive)
                        .map((m) => {
                          const unit = unitMap.get(m.unitId);
                          const avail = centralStockMap.get(m.id) ?? 0;
                          return (
                            <option key={m.id} value={m.id}>
                              {m.name} (Stok Pusat: {formatQty(avail, unit?.symbol)})
                            </option>
                          );
                        })}
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="Qty kirim"
                      aria-label={`Qty kirim baris ${idx + 1}`}
                      {...register(`items.${idx}.qtySent`)}
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    {fields.length > 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600"
                        onClick={() => remove(idx)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Field label="Catatan Pengiriman" htmlFor="shp-notes">
            <Textarea id="shp-notes" rows={2} {...register('notes')} />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              Kirim ke Cabang
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
