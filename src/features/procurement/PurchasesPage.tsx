'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';
import { masterDataApi, procurementApi } from '@/api';
import {
  AlertBanner,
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
import { calculateLineSubtotal, calculateProcurementTotal } from '@/lib/calculations';
import { formatDateWIB, formatIDR, formatQty } from '@/lib/formatters';
import { canAccess } from '@/lib/permissions';

const purchaseSchema = z.object({
  supplierId: z.string().min(1, 'Pemasok wajib dipilih'),
  invoiceNo: z.string().optional(),
  notes: z.string(),
  items: z
    .array(
      z.object({
        rawMaterialId: z.string().min(1, 'Pilih bahan baku'),
        qty: z.coerce.number().positive('Qty harus > 0'),
        unitCost: z.coerce.number().min(0, 'Harga satuan >= 0'),
      }),
    )
    .min(1, 'Minimal 1 bahan baku'),
});

type PurchaseFormValues = z.infer<typeof purchaseSchema>;

export function PurchasesPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'procurements', 'create');
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: procurements = [] } = useQuery({
    queryKey: ['procurements'],
    queryFn: () => procurementApi.getProcurements(),
  });
  const { data: suppliers = [] } = useQuery({
    queryKey: ['master', 'suppliers'],
    queryFn: () => masterDataApi.getSuppliers(),
  });
  const { data: rawMaterials = [] } = useQuery({
    queryKey: ['master', 'raw-materials'],
    queryFn: () => masterDataApi.getRawMaterials(),
  });
  const { data: units = [] } = useQuery({
    queryKey: ['master', 'units'],
    queryFn: () => masterDataApi.getUnits(),
  });

  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);
  const materialMap = useMemo(() => new Map(rawMaterials.map((m) => [m.id, m])), [rawMaterials]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const {
    register,
    control,
    watch,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PurchaseFormValues>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      supplierId: '',
      invoiceNo: '',
      notes: '',
      items: [{ rawMaterialId: '', qty: 10, unitCost: 50000 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const watchedItems = watch('items');

  const estimatedTotal = useMemo(() => {
    try {
      return calculateProcurementTotal(
        (watchedItems ?? []).map((i) => ({
          qty: Number(i.qty) || 0,
          unitCost: Number(i.unitCost) || 0,
        })),
      );
    } catch {
      return 0;
    }
  }, [watchedItems]);

  const createMutation = useMutation({
    mutationFn: (values: PurchaseFormValues) => procurementApi.createProcurement(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procurements'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify('Pengadaan berhasil dicatat & stok Pusat bertambah', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan pengadaan'),
  });

  const openModal = () => {
    setFormError(null);
    const activeSuppliers = suppliers.filter((s) => s.isActive);
    const activeMaterials = rawMaterials.filter((m) => m.isActive);
    reset({
      supplierId: activeSuppliers[0]?.id ?? '',
      invoiceNo: '',
      notes: '',
      items: [
        {
          rawMaterialId: activeMaterials[0]?.id ?? '',
          qty: 10,
          unitCost: 25000,
        },
      ],
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Pengadaan Bahan Baku (Pusat)"
        subtitle="Pencatatan pembelian bahan baku dari pemasok yang otomatis menambah stok cabang Pusat."
        actions={
          canCreate && (
            <Button onClick={openModal}>
              <Plus className="h-4 w-4" />
              Catat Pembelian
            </Button>
          )
        }
      />

      {procurements.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat pembelian"
          description="Catat pembelian bahan baku dari pemasok untuk menambah stok di Pusat."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">No. Faktur</th>
                  <th className="px-4 py-3">Tanggal (WIB)</th>
                  <th className="px-4 py-3">Pemasok</th>
                  <th className="px-4 py-3">Rincian Item</th>
                  <th className="px-4 py-3 text-right">Total Biaya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {procurements.map((prc) => (
                  <tr key={prc.id} className="align-top hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1C1917]">
                      {prc.invoiceNo}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">
                      {formatDateWIB(prc.purchasedAt, true)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1C1917]">
                        {supplierMap.get(prc.supplierId)?.name ?? prc.supplierId}
                      </p>
                      {prc.notes && <p className="text-xs text-[#78716C]">{prc.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <ul className="space-y-1 text-xs">
                        {prc.items.map((item) => {
                          const mat = materialMap.get(item.rawMaterialId);
                          const unit = mat ? unitMap.get(mat.unitId) : undefined;
                          return (
                            <li key={item.id} className="text-[#44403C]">
                              <span className="font-medium">{mat?.name ?? item.rawMaterialId}</span>
                              {' — '}
                              <span className="font-mono">
                                {formatQty(item.qty, unit?.symbol)} &times; {formatIDR(item.unitCost)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-[#9A3412] tabular-nums">
                      {formatIDR(prc.totalCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Catat Pengadaan Bahan Baku"
        subtitle="Stok bahan baku di Pusat akan bertambah otomatis setelah disimpan."
        maxWidth="max-w-2xl"
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Pemasok" htmlFor="prc-sup" error={errors.supplierId?.message} required>
              <Select id="prc-sup" {...register('supplierId')}>
                {suppliers
                  .filter((s) => s.isActive)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field
              label="No. Faktur (Opsional)"
              htmlFor="prc-inv"
              hint="Kosongkan untuk nomor PO otomatis."
            >
              <Input id="prc-inv" placeholder="Otomatis PO-YYYYMMDD-xxx" {...register('invoiceNo')} />
            </Field>
          </div>

          <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF7F2]/80 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-[#44403C] uppercase">
                Daftar Bahan Dibeli
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  append({
                    rawMaterialId: rawMaterials.find((m) => m.isActive)?.id ?? '',
                    qty: 1,
                    unitCost: 0,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Baris
              </Button>
            </div>
            <div className="space-y-2.5">
              {fields.map((field, idx) => {
                const qty = Number(watchedItems?.[idx]?.qty) || 0;
                const cost = Number(watchedItems?.[idx]?.unitCost) || 0;
                const sub = qty > 0 && cost >= 0 ? calculateLineSubtotal(qty, cost) : 0;
                return (
                  <div key={field.id} className="grid grid-cols-12 items-center gap-2">
                    <div className="col-span-5">
                      <Select {...register(`items.${idx}.rawMaterialId`)}>
                        {rawMaterials
                          .filter((m) => m.isActive)
                          .map((m) => {
                            const unit = unitMap.get(m.unitId);
                            return (
                              <option key={m.id} value={m.id}>
                                {m.name} ({unit?.symbol ?? ''})
                              </option>
                            );
                          })}
                      </Select>
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="Qty"
                        {...register(`items.${idx}.qty`)}
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        step="500"
                        placeholder="Harga/satuan"
                        {...register(`items.${idx}.unitCost`)}
                      />
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1">
                      <span className="hidden font-mono text-[11px] text-[#57534E] sm:inline">
                        {formatIDR(sub)}
                      </span>
                      {fields.length > 1 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => remove(idx)}
                          aria-label="Hapus baris"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#E7E0D6] pt-3">
              <span className="text-xs font-semibold text-[#57534E]">Total Pengadaan</span>
              <span className="font-mono text-base font-bold text-[#9A3412] tabular-nums">
                {formatIDR(estimatedTotal)}
              </span>
            </div>
          </div>

          <Field label="Catatan" htmlFor="prc-notes">
            <Textarea id="prc-notes" rows={2} {...register('notes')} />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              Simpan Pengadaan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
