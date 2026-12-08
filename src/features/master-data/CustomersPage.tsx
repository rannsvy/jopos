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
import type { Customer } from '@/types/domain';
import { MasterToolbar, type StatusFilter } from './MasterToolbar';

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Nama pelanggan wajib diisi'),
  phone: z.string().trim().min(5, 'Nomor telepon wajib diisi'),
  address: z.string().trim().min(3, 'Alamat wajib diisi'),
  notes: z.string(),
  isActive: z.boolean(),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

export function CustomersPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'master_customers', 'create');
  const canUpdate = canAccess(role, 'master_customers', 'update');
  const canDelete = canAccess(role, 'master_customers', 'delete');

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: customers = [] } = useQuery({
    queryKey: ['master', 'customers'],
    queryFn: () => masterDataApi.getCustomers(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: { name: '', phone: '', address: '', notes: '', isActive: true },
  });

  const saveMutation = useMutation({
    mutationFn: (values: CustomerFormValues) =>
      editing
        ? masterDataApi.updateCustomer(editing.id, values)
        : masterDataApi.createCustomer(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'customers'] });
      notify(editing ? 'Pelanggan diperbarui' : 'Pelanggan baru ditambahkan', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan pelanggan'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => masterDataApi.deactivateCustomer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'customers'] });
      notify('Pelanggan dinonaktifkan', 'info');
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter === 'ACTIVE' && !c.isActive) return false;
      if (statusFilter === 'INACTIVE' && c.isActive) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
    });
  }, [customers, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({ name: '', phone: '', address: '', notes: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (cust: Customer) => {
    setEditing(cust);
    setFormError(null);
    reset({
      name: cust.name,
      phone: cust.phone,
      address: cust.address,
      notes: cust.notes,
      isActive: cust.isActive,
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Master Pelanggan"
        subtitle="Data pelanggan untuk pencatatan pemesanan partai besar (data pasif tanpa login)."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tambah Pelanggan
            </Button>
          )
        }
      />

      <MasterToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        placeholder="Cari nama atau nomor HP pelanggan..."
      />

      {filtered.length === 0 ? (
        <EmptyState title="Pelanggan tidak ditemukan" description="Tambahkan data pelanggan baru." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">Nama Pelanggan</th>
                  <th className="px-4 py-3">Kontak &amp; Alamat</th>
                  <th className="px-4 py-3">Catatan</th>
                  <th className="px-4 py-3">Status</th>
                  {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-semibold text-[#1C1917]">{c.name}</td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">
                      <p className="font-mono">{c.phone}</p>
                      <p>{c.address}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">{c.notes || '-'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={c.isActive ? 'success' : 'neutral'}>
                        {c.isActive ? 'Aktif' : 'Non-Aktif'}
                      </Badge>
                    </td>
                    {(canUpdate || canDelete) && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canUpdate && (
                            <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          )}
                          {canDelete && c.isActive && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:bg-red-50"
                              onClick={() => deactivateMutation.mutate(c.id)}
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
        title={editing ? 'Edit Pelanggan' : 'Tambah Pelanggan Baru'}
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <Field label="Nama Pelanggan" htmlFor="cst-name" error={errors.name?.message} required>
            <Input id="cst-name" {...register('name')} />
          </Field>
          <Field label="Nomor Telepon" htmlFor="cst-phone" error={errors.phone?.message} required>
            <Input id="cst-phone" {...register('phone')} />
          </Field>
          <Field label="Alamat" htmlFor="cst-address" error={errors.address?.message} required>
            <Textarea id="cst-address" rows={2} {...register('address')} />
          </Field>
          <Field label="Catatan" htmlFor="cst-notes">
            <Textarea id="cst-notes" rows={2} {...register('notes')} />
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
