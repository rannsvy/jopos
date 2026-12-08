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
  Textarea,
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { canAccess } from '@/lib/permissions';
import type { Supplier } from '@/types/domain';
import { MasterToolbar, type StatusFilter } from './MasterToolbar';

const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Nama pemasok wajib diisi'),
  phone: z.string().trim().min(5, 'Nomor telepon wajib diisi'),
  address: z.string().trim().min(3, 'Alamat wajib diisi'),
  notes: z.string(),
  isActive: z.boolean(),
});

type SupplierFormValues = z.infer<typeof supplierSchema>;

export function SuppliersPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'master_suppliers', 'create');
  const canUpdate = canAccess(role, 'master_suppliers', 'update');
  const canDelete = canAccess(role, 'master_suppliers', 'delete');

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: suppliers = [] } = useQuery({
    queryKey: ['master', 'suppliers'],
    queryFn: () => masterDataApi.getSuppliers(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: { name: '', phone: '', address: '', notes: '', isActive: true },
  });

  const saveMutation = useMutation({
    mutationFn: (values: SupplierFormValues) =>
      editing
        ? masterDataApi.updateSupplier(editing.id, values)
        : masterDataApi.createSupplier(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'suppliers'] });
      notify(editing ? 'Pemasok diperbarui' : 'Pemasok baru ditambahkan', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan pemasok'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => masterDataApi.deactivateSupplier(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'suppliers'] });
      notify('Pemasok dinonaktifkan', 'info');
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (statusFilter === 'ACTIVE' && !s.isActive) return false;
      if (statusFilter === 'INACTIVE' && s.isActive) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.phone.toLowerCase().includes(q);
    });
  }, [suppliers, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({ name: '', phone: '', address: '', notes: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (sup: Supplier) => {
    setEditing(sup);
    setFormError(null);
    reset({
      name: sup.name,
      phone: sup.phone,
      address: sup.address,
      notes: sup.notes,
      isActive: sup.isActive,
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Master Pemasok"
        subtitle="Daftar pemasok bahan baku untuk transaksi pengadaan di Pusat (data pasif tanpa login)."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tambah Pemasok
            </Button>
          )
        }
      />

      <MasterToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        placeholder="Cari nama atau telepon pemasok..."
      />

      {filtered.length === 0 ? (
        <EmptyState title="Pemasok tidak ditemukan" description="Ubah kata kunci atau tambah pemasok." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">Nama Pemasok</th>
                  <th className="px-4 py-3">Kontak &amp; Alamat</th>
                  <th className="px-4 py-3">Catatan</th>
                  <th className="px-4 py-3">Status</th>
                  {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-semibold text-[#1C1917]">{s.name}</td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">
                      <p className="font-mono">{s.phone}</p>
                      <p>{s.address}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">{s.notes || '-'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={s.isActive ? 'success' : 'neutral'}>
                        {s.isActive ? 'Aktif' : 'Non-Aktif'}
                      </Badge>
                    </td>
                    {(canUpdate || canDelete) && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canUpdate && (
                            <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          )}
                          {canDelete && s.isActive && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:bg-red-50"
                              onClick={() => deactivateMutation.mutate(s.id)}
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
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Pemasok' : 'Tambah Pemasok Baru'}
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <Field label="Nama Pemasok" htmlFor="sup-name" error={errors.name?.message} required>
            <Input id="sup-name" {...register('name')} />
          </Field>
          <Field label="Nomor Telepon" htmlFor="sup-phone" error={errors.phone?.message} required>
            <Input id="sup-phone" {...register('phone')} />
          </Field>
          <Field label="Alamat" htmlFor="sup-address" error={errors.address?.message} required>
            <Textarea id="sup-address" rows={2} {...register('address')} />
          </Field>
          <Field label="Catatan" htmlFor="sup-notes">
            <Textarea id="sup-notes" rows={2} {...register('notes')} />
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
