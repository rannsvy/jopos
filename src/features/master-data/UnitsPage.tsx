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
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { canAccess } from '@/lib/permissions';
import type { Unit } from '@/types/domain';
import { MasterToolbar, type StatusFilter } from './MasterToolbar';

const unitSchema = z.object({
  name: z.string().trim().min(1, 'Nama satuan wajib diisi'),
  symbol: z.string().trim().min(1, 'Simbol satuan wajib diisi'),
  isActive: z.boolean(),
});

type UnitFormValues = z.infer<typeof unitSchema>;

export function UnitsPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'master_units', 'create');
  const canUpdate = canAccess(role, 'master_units', 'update');
  const canDelete = canAccess(role, 'master_units', 'delete');

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: units = [] } = useQuery({
    queryKey: ['master', 'units'],
    queryFn: () => masterDataApi.getUnits(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UnitFormValues>({
    resolver: zodResolver(unitSchema),
    defaultValues: { name: '', symbol: '', isActive: true },
  });

  const saveMutation = useMutation({
    mutationFn: (values: UnitFormValues) =>
      editing ? masterDataApi.updateUnit(editing.id, values) : masterDataApi.createUnit(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'units'] });
      notify(editing ? 'Satuan diperbarui' : 'Satuan baru ditambahkan', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan satuan'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => masterDataApi.deactivateUnit(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'units'] });
      notify('Satuan dinonaktifkan', 'info');
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (statusFilter === 'ACTIVE' && !u.isActive) return false;
      if (statusFilter === 'INACTIVE' && u.isActive) return false;
      if (!q) return true;
      return u.name.toLowerCase().includes(q) || u.symbol.toLowerCase().includes(q);
    });
  }, [units, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({ name: '', symbol: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (unit: Unit) => {
    setEditing(unit);
    setFormError(null);
    reset({ name: unit.name, symbol: unit.symbol, isActive: unit.isActive });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Master Satuan"
        subtitle="Satuan dasar untuk pengukuran stok bahan baku (kg, gram, pcs, liter)."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tambah Satuan
            </Button>
          )
        }
      />

      <MasterToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        placeholder="Cari nama atau simbol satuan..."
      />

      {filtered.length === 0 ? (
        <EmptyState title="Belum ada satuan" description="Tambahkan satuan bahan baku." />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
              <tr>
                <th className="px-4 py-3">Nama Satuan</th>
                <th className="px-4 py-3">Simbol</th>
                <th className="px-4 py-3">Status</th>
                {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DE]">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-[#FAF7F2]/60">
                  <td className="px-4 py-3 font-semibold text-[#1C1917]">{u.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{u.symbol}</td>
                  <td className="px-4 py-3">
                    <Badge tone={u.isActive ? 'success' : 'neutral'}>
                      {u.isActive ? 'Aktif' : 'Non-Aktif'}
                    </Badge>
                  </td>
                  {(canUpdate || canDelete) && (
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canUpdate && (
                          <Button size="sm" variant="ghost" onClick={() => openEdit(u)}>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        )}
                        {canDelete && u.isActive && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => deactivateMutation.mutate(u.id)}
                          >
                            <PowerOff className="h-3.5 w-3.5" />
                            Nonaktifkan
                          </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Satuan' : 'Tambah Satuan Baru'}
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <Field label="Nama Satuan" htmlFor="unit-name" error={errors.name?.message} required>
            <Input id="unit-name" placeholder="Kilogram" {...register('name')} />
          </Field>
          <Field label="Simbol" htmlFor="unit-symbol" error={errors.symbol?.message} required>
            <Input id="unit-symbol" placeholder="kg" {...register('symbol')} />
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
