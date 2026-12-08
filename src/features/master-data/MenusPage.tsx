'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, PowerOff, Trash2 } from 'lucide-react';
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
import { formatIDR, formatQty } from '@/lib/formatters';
import { canAccess } from '@/lib/permissions';
import type { Menu } from '@/types/domain';
import { MasterToolbar, type StatusFilter } from './MasterToolbar';

const menuSchema = z.object({
  sku: z.string().trim().min(2, 'SKU menu wajib diisi'),
  name: z.string().trim().min(2, 'Nama menu wajib diisi'),
  category: z.string().trim().min(2, 'Kategori wajib diisi'),
  sellingPrice: z.coerce.number().min(0, 'Harga jual tidak boleh negatif'),
  isActive: z.boolean(),
  recipes: z.array(
    z.object({
      rawMaterialId: z.string().min(1, 'Pilih bahan baku'),
      qtyPerUnit: z.coerce.number().positive('Takaran harus > 0'),
    }),
  ),
});

type MenuFormValues = z.infer<typeof menuSchema>;

export function MenusPage() {
  const role = useAuthStore((s) => s.session!.user.role);
  const canCreate = canAccess(role, 'master_menus', 'create');
  const canUpdate = canAccess(role, 'master_menus', 'update');
  const canDelete = canAccess(role, 'master_menus', 'delete');

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Menu | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: menus = [] } = useQuery({
    queryKey: ['master', 'menus'],
    queryFn: () => masterDataApi.getMenus(),
  });
  const { data: rawMaterials = [] } = useQuery({
    queryKey: ['master', 'raw-materials'],
    queryFn: () => masterDataApi.getRawMaterials(),
  });
  const { data: units = [] } = useQuery({
    queryKey: ['master', 'units'],
    queryFn: () => masterDataApi.getUnits(),
  });

  const materialMap = useMemo(() => new Map(rawMaterials.map((m) => [m.id, m])), [rawMaterials]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MenuFormValues>({
    resolver: zodResolver(menuSchema),
    defaultValues: {
      sku: '',
      name: '',
      category: 'Pempek Besar',
      sellingPrice: 15000,
      isActive: true,
      recipes: [],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'recipes' });

  const saveMutation = useMutation({
    mutationFn: (values: MenuFormValues) =>
      editing ? masterDataApi.updateMenu(editing.id, values) : masterDataApi.createMenu(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'menus'] });
      notify(editing ? 'Menu & resep diperbarui' : 'Menu baru ditambahkan', 'success');
      setModalOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan menu'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => masterDataApi.deactivateMenu(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['master', 'menus'] });
      notify('Menu dinonaktifkan', 'info');
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menus.filter((m) => {
      if (statusFilter === 'ACTIVE' && !m.isActive) return false;
      if (statusFilter === 'INACTIVE' && m.isActive) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [menus, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    reset({
      sku: '',
      name: '',
      category: 'Pempek Besar',
      sellingPrice: 15000,
      isActive: true,
      recipes: rawMaterials[0] ? [{ rawMaterialId: rawMaterials[0].id, qtyPerUnit: 0.1 }] : [],
    });
    setModalOpen(true);
  };

  const openEdit = (menu: Menu) => {
    setEditing(menu);
    setFormError(null);
    reset({
      sku: menu.sku,
      name: menu.name,
      category: menu.category,
      sellingPrice: menu.sellingPrice,
      isActive: menu.isActive,
      recipes: menu.recipes.map((r) => ({
        rawMaterialId: r.rawMaterialId,
        qtyPerUnit: r.qtyPerUnit,
      })),
    });
    setModalOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Master Menu & Resep Bahan"
        subtitle="Kelola daftar menu pempek, harga jual, dan komposisi bahan baku otomatis untuk produksi."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Tambah Menu
            </Button>
          )
        }
      />

      <MasterToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        placeholder="Cari SKU, nama menu, atau kategori..."
      />

      {filtered.length === 0 ? (
        <EmptyState title="Menu tidak ditemukan" description="Coba ubah filter pencarian." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Menu &amp; Kategori</th>
                  <th className="px-4 py-3">Harga Jual</th>
                  <th className="px-4 py-3">Resep Per Porsi</th>
                  <th className="px-4 py-3">Status</th>
                  {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{m.sku}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1C1917]">{m.name}</p>
                      <p className="text-xs text-[#78716C]">{m.category}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm font-semibold tabular-nums">
                      {formatIDR(m.sellingPrice)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {m.recipes.length === 0 ? (
                          <span className="text-xs text-[#A8A29E]">Belum ada resep</span>
                        ) : (
                          m.recipes.map((r) => {
                            const mat = materialMap.get(r.rawMaterialId);
                            const unit = mat ? unitMap.get(mat.unitId) : undefined;
                            return (
                              <Badge key={r.id} tone="neutral">
                                {mat?.name ?? r.rawMaterialId}: {formatQty(r.qtyPerUnit, unit?.symbol)}
                              </Badge>
                            );
                          })
                        )}
                      </div>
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
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Menu & Resep' : 'Tambah Menu Baru'}
        maxWidth="max-w-2xl"
      >
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="SKU Menu" htmlFor="mn-sku" error={errors.sku?.message} required>
              <Input id="mn-sku" placeholder="MN-KPS-02" {...register('sku')} />
            </Field>
            <Field label="Kategori" htmlFor="mn-cat" error={errors.category?.message} required>
              <Input id="mn-cat" placeholder="Pempek Besar" {...register('category')} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nama Menu" htmlFor="mn-name" error={errors.name?.message} required>
              <Input id="mn-name" {...register('name')} />
            </Field>
            <Field
              label="Harga Jual (IDR)"
              htmlFor="mn-price"
              error={errors.sellingPrice?.message}
              required
            >
              <Input id="mn-price" type="number" step="500" {...register('sellingPrice')} />
            </Field>
          </div>

          <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF7F2]/80 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-[#44403C] uppercase">
                Resep Bahan per 1 Porsi
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  append({
                    rawMaterialId: rawMaterials[0]?.id ?? '',
                    qtyPerUnit: 0.1,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Bahan
              </Button>
            </div>
            <div className="space-y-2.5">
              {fields.map((field, idx) => (
                <div key={field.id} className="grid grid-cols-12 items-start gap-2">
                  <div className="col-span-7">
                    <Select {...register(`recipes.${idx}.rawMaterialId`)}>
                      {rawMaterials.map((rm) => {
                        const unit = unitMap.get(rm.unitId);
                        return (
                          <option key={rm.id} value={rm.id}>
                            {rm.name} ({unit?.symbol ?? ''})
                          </option>
                        );
                      })}
                    </Select>
                  </div>
                  <div className="col-span-4">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Takaran"
                      {...register(`recipes.${idx}.qtyPerUnit`)}
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600"
                      onClick={() => remove(idx)}
                      aria-label="Hapus bahan"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {fields.length === 0 && (
                <p className="text-xs text-[#78716C]">
                  Belum ada bahan resep. Klik &quot;Tambah Bahan&quot; agar produksi otomatis mengurangi stok.
                </p>
              )}
            </div>
          </div>

          {editing && (
            <label className="flex items-center gap-2 text-sm text-[#44403C]">
              <input type="checkbox" {...register('isActive')} className="h-4 w-4 accent-[#9A3412]" />
              Menu aktif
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
