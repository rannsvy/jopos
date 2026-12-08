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
import { canAccess } from '@/lib/permissions';
import type { User } from '@/types/domain';
import { MasterToolbar, type StatusFilter } from './MasterToolbar';

const userSchema = z.object({
  employeeName: z.string().trim().min(2, 'Nama pegawai wajib diisi'),
  username: z.string().trim().min(3, 'Username minimal 3 karakter'),
  password: z.string().optional(),
  role: z.enum(['OWNER', 'ADMIN', 'CASHIER']),
  branchId: z.string().min(1, 'Cabang penugasan wajib dipilih'),
  isActive: z.boolean(),
});

type UserFormValues = z.infer<typeof userSchema>;

export function UsersPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'master_users', 'create');
  const canUpdate = canAccess(role, 'master_users', 'update');
  const canDelete = canAccess(role, 'master_users', 'delete');

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: users = [] } = useQuery({
    queryKey: ['master', 'users'],
    queryFn: () => masterDataApi.getUsers(),
  });
  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      employeeName: '',
      username: '',
      password: '',
      role: 'CASHIER',
      branchId: '',
      isActive: true,
    },
  });

  const saveMutation = useMutation({
    mutationFn: (values: UserFormValues) => {
      if (!editing && (!values.password || values.password.length < 8)) {
        throw new Error('Kata sandi minimal 8 karakter untuk akun baru.');
      }
      const payload = {
        ...values,
        password: values.password?.trim() ? values.password : undefined,
      };
      return editing
        ? masterDataApi.updateUser(editing.id, payload)
        : masterDataApi.createUser(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'users'] });
      notify(editing ? 'Data pegawai diperbarui' : 'Akun pegawai baru dibuat', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan akun'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => masterDataApi.deactivateUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'users'] });
      notify('Akun pegawai dinonaktifkan', 'info');
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter === 'ACTIVE' && !u.isActive) return false;
      if (statusFilter === 'INACTIVE' && u.isActive) return false;
      if (!q) return true;
      return (
        u.employeeName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({
      employeeName: '',
      username: '',
      password: '',
      role: 'CASHIER',
      branchId: branches[0]?.id ?? '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (user: User) => {
    setEditing(user);
    setFormError(null);
    reset({
      employeeName: user.employeeName,
      username: user.username,
      password: '',
      role: user.role,
      branchId: user.branchId,
      isActive: user.isActive,
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Master Pegawai & Akun"
        subtitle="Atur peran (Pemilik, Admin Pusat, Kasir) serta cabang penugasan masing-masing pegawai."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tambah Pegawai
            </Button>
          )
        }
      />

      <MasterToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        placeholder="Cari nama pegawai atau username..."
      />

      {filtered.length === 0 ? (
        <EmptyState title="Data pegawai kosong" description="Tidak ada pegawai yang sesuai filter." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">Nama Pegawai</th>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Cabang</th>
                  <th className="px-4 py-3">Status</th>
                  {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-semibold text-[#1C1917]">{u.employeeName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#57534E]">@{u.username}</td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={u.role === 'OWNER' ? 'cuko' : u.role === 'ADMIN' ? 'info' : 'neutral'}
                      >
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#44403C]">
                      {branchMap.get(u.branchId)?.name ?? u.branchId}
                    </td>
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
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Pegawai' : 'Tambah Pegawai Baru'}
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <Field
            label="Nama Pegawai"
            htmlFor="usr-name"
            error={errors.employeeName?.message}
            required
          >
            <Input id="usr-name" {...register('employeeName')} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Username" htmlFor="usr-username" error={errors.username?.message} required>
              <Input id="usr-username" {...register('username')} />
            </Field>
            <Field
              label={editing ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi (Min. 8 karakter)'}
              htmlFor="usr-password"
              error={errors.password?.message}
              required={!editing}
            >
              <Input id="usr-password" type="password" {...register('password')} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Peran (Role)" htmlFor="usr-role" error={errors.role?.message} required>
              <Select id="usr-role" {...register('role')}>
                <option value="CASHIER">CASHIER (Kasir Cabang)</option>
                <option value="ADMIN">ADMIN (Admin Pusat)</option>
                <option value="OWNER">OWNER (Pemilik)</option>
              </Select>
            </Field>
            <Field
              label="Cabang Penugasan"
              htmlFor="usr-branch"
              error={errors.branchId?.message}
              hint="Admin Pusat wajib pada cabang CENTRAL."
              required
            >
              <Select id="usr-branch" {...register('branchId')}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.type})
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {editing && (
            <label className="flex items-center gap-2 text-sm text-[#44403C]">
              <input type="checkbox" {...register('isActive')} className="h-4 w-4 accent-[#9A3412]" />
              Akun aktif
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
