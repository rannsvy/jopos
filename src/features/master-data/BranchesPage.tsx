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
  Textarea,
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { canAccess } from '@/lib/permissions';
import type { Branch } from '@/types/domain';
import { MasterToolbar, type StatusFilter } from './MasterToolbar';

const branchSchema = z.object({
  code: z.string().trim().min(2, 'Kode minimal 2 karakter'),
  name: z.string().trim().min(2, 'Nama cabang wajib diisi'),
  type: z.enum(['CENTRAL', 'BRANCH']),
  address: z.string().trim().min(3, 'Alamat wajib diisi'),
  phone: z.string().trim().min(5, 'No. telepon wajib diisi'),
  isActive: z.boolean(),
});

type BranchFormValues = z.infer<typeof branchSchema>;

export function BranchesPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'master_branches', 'create');
  const canUpdate = canAccess(role, 'master_branches', 'update');
  const canDelete = canAccess(role, 'master_branches', 'delete');

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BranchFormValues>({
    resolver: zodResolver(branchSchema),
    defaultValues: { code: '', name: '', type: 'BRANCH', address: '', phone: '', isActive: true },
  });

  const saveMutation = useMutation({
    mutationFn: (values: BranchFormValues) =>
      editing
        ? masterDataApi.updateBranch(editing.id, values)
        : masterDataApi.createBranch(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'branches'] });
      notify(editing ? 'Cabang berhasil diperbarui' : 'Cabang baru ditambahkan', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan cabang'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => masterDataApi.deactivateBranch(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'branches'] });
      notify('Cabang dinonaktifkan (soft delete)', 'info');
    },
    onError: (err) =>
      notify(err instanceof Error ? err.message : 'Gagal menonaktifkan cabang', 'error'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      if (statusFilter === 'ACTIVE' && !b.isActive) return false;
      if (statusFilter === 'INACTIVE' && b.isActive) return false;
      if (!q) return true;
      return b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q);
    });
  }, [branches, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({ code: '', name: '', type: 'BRANCH', address: '', phone: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (branch: Branch) => {
    setEditing(branch);
    setFormError(null);
    reset({
      code: branch.code,
      name: branch.name,
      type: branch.type,
      address: branch.address,
      phone: branch.phone,
      isActive: branch.isActive,
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Master Cabang"
        subtitle="Kelola rumah makan pusat (CENTRAL) dan cabang operasional Dapur'e Mamiku."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tambah Cabang
            </Button>
          )
        }
      />

      <MasterToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        placeholder="Cari kode atau nama cabang..."
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data cabang yang cocok"
          description="Ubah kata kunci pencarian atau tambah cabang baru."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Cabang</th>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3">Alamat &amp; Telepon</th>
                  <th className="px-4 py-3">Status</th>
                  {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{b.code}</td>
                    <td className="px-4 py-3 font-semibold text-[#1C1917]">{b.name}</td>
                    <td className="px-4 py-3">
                      <Badge tone={b.type === 'CENTRAL' ? 'cuko' : 'info'}>
                        {b.type === 'CENTRAL' ? 'Pusat' : 'Cabang'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#57534E]">
                      <p>{b.address}</p>
                      <p className="font-mono text-[11px]">{b.phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={b.isActive ? 'success' : 'neutral'}>
                        {b.isActive ? 'Aktif' : 'Non-Aktif'}
                      </Badge>
                    </td>
                    {(canUpdate || canDelete) && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canUpdate && (
                            <Button size="sm" variant="ghost" onClick={() => openEdit(b)}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          )}
                          {canDelete && b.isActive && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() => deactivateMutation.mutate(b.id)}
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
        title={editing ? 'Edit Cabang' : 'Tambah Cabang Baru'}
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form
          onSubmit={handleSubmit((v) => saveMutation.mutate(v))}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Kode Cabang" htmlFor="br-code" error={errors.code?.message} required>
              <Input id="br-code" placeholder="CBG-03" {...register('code')} />
            </Field>
            <Field label="Tipe" htmlFor="br-type" error={errors.type?.message} required>
              <Select id="br-type" {...register('type')}>
                <option value="BRANCH">Cabang (BRANCH)</option>
                <option value="CENTRAL">Pusat (CENTRAL)</option>
              </Select>
            </Field>
          </div>
          <Field label="Nama Cabang" htmlFor="br-name" error={errors.name?.message} required>
            <Input id="br-name" placeholder="Cabang Sidoarjo" {...register('name')} />
          </Field>
          <Field label="Alamat" htmlFor="br-address" error={errors.address?.message} required>
            <Textarea id="br-address" rows={2} {...register('address')} />
          </Field>
          <Field label="Nomor Telepon" htmlFor="br-phone" error={errors.phone?.message} required>
            <Input id="br-phone" placeholder="031-xxxxxxx" {...register('phone')} />
          </Field>
          {editing && (
            <label className="flex items-center gap-2 text-sm text-[#44403C]">
              <input type="checkbox" {...register('isActive')} className="h-4 w-4 accent-[#9A3412]" />
              Cabang aktif
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting || saveMutation.isPending}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
