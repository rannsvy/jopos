'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, PowerOff } from 'lucide-react';
import { masterDataApi } from '@/api';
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
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { formatQty } from '@/lib/formatters';
import { canAccess } from '@/lib/permissions';
import type { RawMaterial } from '@/types/domain';
import { MasterToolbar, type StatusFilter } from './MasterToolbar';

const rawMaterialSchema = z.object({
  sku: z.string().trim().min(2, 'SKU wajib diisi'),
  name: z.string().trim().min(2, 'Nama bahan wajib diisi'),
  unitId: z.string().min(1, 'Satuan wajib dipilih'),
  minStockThreshold: z.coerce.number().min(0, 'Batas stok minimum tidak boleh negatif'),
  isActive: z.boolean(),
});

type RawMaterialFormValues = z.infer<typeof rawMaterialSchema>;

export function RawMaterialsPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'master_raw_materials', 'create');
  const canUpdate = canAccess(role, 'master_raw_materials', 'update');
  const canDelete = canAccess(role, 'master_raw_materials', 'delete');

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RawMaterial | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: materials = [] } = useQuery({
    queryKey: ['master', 'raw-materials'],
    queryFn: () => masterDataApi.getRawMaterials(),
  });
  const { data: units = [] } = useQuery({
    queryKey: ['master', 'units'],
    queryFn: () => masterDataApi.getUnits(),
  });

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RawMaterialFormValues>({
    resolver: zodResolver(rawMaterialSchema),
    defaultValues: { sku: '', name: '', unitId: '', minStockThreshold: 10, isActive: true },
  });

  const saveMutation = useMutation({
    mutationFn: (values: RawMaterialFormValues) =>
      editing
        ? masterDataApi.updateRawMaterial(editing.id, values)
        : masterDataApi.createRawMaterial(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'raw-materials'] });
      notify(editing ? 'Bahan baku diperbarui' : 'Bahan baku baru ditambahkan', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan bahan'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => masterDataApi.deactivateRawMaterial(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'raw-materials'] });
      notify('Bahan baku dinonaktifkan (soft delete)', 'info');
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (statusFilter === 'ACTIVE' && !m.isActive) return false;
      if (statusFilter === 'INACTIVE' && m.isActive) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.sku.toLowerCase().includes(q);
    });
  }, [materials, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({
      sku: '',
      name: '',
      unitId: units[0]?.id ?? '',
      minStockThreshold: 10,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (mat: RawMaterial) => {
    setEditing(mat);
    setFormError(null);
    reset({
      sku: mat.sku,
      name: mat.name,
      unitId: mat.unitId,
      minStockThreshold: mat.minStockThreshold,
      isActive: mat.isActive,
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Master Bahan Baku"
        subtitle="Daftar bahan baku utama dapur pempek beserta ambang batas peringatan stok menipis."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tambah Bahan Baku
            </Button>
          )
        }
      />

      <MasterToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        placeholder="Cari SKU atau nama bahan baku..."
      />

      {filtered.length === 0 ? (
        <EmptyState title="Bahan baku tidak ditemukan" description="Coba ubah filter pencarian." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Nama Bahan Baku</th>
                  <th className="px-4 py-3">Satuan</th>
                  <th className="px-4 py-3">Batas Min. Stok</th>
                  <th className="px-4 py-3">Status</th>
                  {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filtered.map((m) => {
                  const unit = unitMap.get(m.unitId);
                  return (
                    <tr key={m.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{m.sku}</td>
                      <td className="px-4 py-3 font-semibold text-[#1C1917]">{m.name}</td>
                      <td className="px-4 py-3 text-xs">
                        {unit ? `${unit.name} (${unit.symbol})` : m.unitId}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {formatQty(m.minStockThreshold, unit?.symbol)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={m.isActive ? 'success' : 'neutral'}>
                          {m.isActive ? 'Aktif' : 'Non-Aktif'}
                        </Badge>
                      </td>
                      {(canUpdate || canDelete) && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canUpdate && (
                              <Button size="sm" variant="ghost" onClick={() => openEdit(m)}>
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                            )}
                            {canDelete && m.isActive && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-red-600 hover:bg-red-50"
                                onClick={() => deactivateMutation.mutate(m.id)}
                              >
                                <PowerOff className="h-3.5 w-3.5" />
                                Nonaktifkan
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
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
        title={editing ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="SKU" htmlFor="rm-sku" error={errors.sku?.message} required>
              <Input id="rm-sku" placeholder="BHN-IKN-02" {...register('sku')} />
            </Field>
            <Field label="Satuan Dasar" htmlFor="rm-unit" error={errors.unitId?.message} required>
              <Select id="rm-unit" {...register('unitId')}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Nama Bahan Baku" htmlFor="rm-name" error={errors.name?.message} required>
            <Input id="rm-name" placeholder="Ikan Gabus Giling" {...register('name')} />
          </Field>
          <Field
            label="Ambang Batas Stok Menipis (Low-Stock Threshold)"
            htmlFor="rm-min"
            error={errors.minStockThreshold?.message}
            required
          >
            <Input id="rm-min" type="number" step="0.1" {...register('minStockThreshold')} />
          </Field>
          {editing && (
            <label className="flex items-center gap-2 text-sm text-[#44403C]">
              <input type="checkbox" {...register('isActive')} className="h-4 w-4 accent-[#9A3412]" />
              Aktif
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
