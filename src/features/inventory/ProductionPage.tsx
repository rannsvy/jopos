'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Factory, AlertTriangle } from 'lucide-react';
import { inventoryApi, masterDataApi } from '@/api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { calculateRecipeRequirement } from '@/lib/calculations';
import { formatDateWIB, formatQty } from '@/lib/formatters';
import { canAccess } from '@/lib/permissions';

interface MaterialUsageRow {
  rawMaterialId: string;
  qtyUsed: string;
}

export function ProductionPage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';
  const canCreate = canAccess(session.user.role, 'production', 'create');
  const queryClient = useQueryClient();

  const [branchId, setBranchId] = useState(session.user.branchId);
  const [menuId, setMenuId] = useState('');
  const [qtyProduced, setQtyProduced] = useState('10');
  const [notes, setNotes] = useState('');
  const [materials, setMaterials] = useState<MaterialUsageRow[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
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
  const { data: rawStocks = [] } = useQuery({
    queryKey: ['inventory', 'raw-stocks', branchId],
    queryFn: () => inventoryApi.getRawStocks(branchId),
    enabled: Boolean(branchId),
  });
  const { data: productions = [] } = useQuery({
    queryKey: ['inventory', 'productions', isCashier ? session.user.branchId : ''],
    queryFn: () => inventoryApi.getProductions(isCashier ? session.user.branchId : undefined),
  });

  const activeMenus = useMemo(() => menus.filter((m) => m.isActive), [menus]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const menuMap = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);
  const materialMap = useMemo(() => new Map(rawMaterials.map((m) => [m.id, m])), [rawMaterials]);
  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const stockMap = useMemo(
    () => new Map(rawStocks.map((s) => [s.rawMaterialId, s.qtyOnHand])),
    [rawStocks],
  );

  // Default select first active menu
  useEffect(() => {
    if (!menuId && activeMenus.length > 0) {
      setMenuId(activeMenus[0].id);
    }
  }, [activeMenus, menuId]);

  // Auto-fill materials from menu recipe whenever menuId or qtyProduced changes
  useEffect(() => {
    const selectedMenu = menuMap.get(menuId);
    const qty = Number(qtyProduced);
    if (!selectedMenu || !Number.isFinite(qty) || qty <= 0) {
      setMaterials([]);
      return;
    }
    setMaterials(
      selectedMenu.recipes.map((r) => ({
        rawMaterialId: r.rawMaterialId,
        qtyUsed: String(calculateRecipeRequirement(r.qtyPerUnit, qty)),
      })),
    );
  }, [menuId, qtyProduced, menuMap]);

  const produceMutation = useMutation({
    mutationFn: () => {
      const qty = Number(qtyProduced);
      if (!menuId) throw new Error('Menu wajib dipilih.');
      if (!Number.isFinite(qty) || qty <= 0) throw new Error('Jumlah produksi harus > 0.');
      const parsedMaterials = materials.map((m) => ({
        rawMaterialId: m.rawMaterialId,
        qtyUsed: Number(m.qtyUsed),
      }));
      return inventoryApi.createProduction({
        branchId,
        menuId,
        qtyProduced: qty,
        notes,
        materials: parsedMaterials,
      });
    },
    onSuccess: (prd) => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify(
        `Produksi ${prd.productionNo} berhasil disimpan (+${prd.qtyProduced} porsi)`,
        'success',
      );
      setNotes('');
      setFormError(null);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal menyimpan produksi'),
  });

  return (
    <div>
      <PageHeader
        title="Pencatatan Produksi Menu"
        subtitle="Konversi bahan baku menjadi stok menu siap jual secara atomik berdasarkan resep menu."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {canCreate && (
          <Card className="p-6 xl:col-span-5">
            <h2 className="font-display text-lg font-bold text-[#1C1917]">Form Produksi Baru</h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Kebutuhan bahan baku terisi otomatis dari resep dan dapat disesuaikan dengan pemakaian aktual.
            </p>

            {formError && (
              <div className="mt-4">
                <AlertBanner tone="error" message={formError} />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFormError(null);
                produceMutation.mutate();
              }}
              className="mt-4 space-y-4"
            >
              <Field label="Cabang Pelaksana" htmlFor="prd-branch" required>
                <Select
                  id="prd-branch"
                  value={branchId}
                  disabled={isCashier}
                  onChange={(e) => setBranchId(e.target.value)}
                >
                  {branches
                    .filter((b) => b.isActive)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                </Select>
              </Field>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Field label="Menu Diproduksi" htmlFor="prd-menu" required>
                    <Select
                      id="prd-menu"
                      value={menuId}
                      onChange={(e) => setMenuId(e.target.value)}
                    >
                      {activeMenus.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="Jumlah (Porsi)" htmlFor="prd-qty" required>
                  <Input
                    id="prd-qty"
                    type="number"
                    min="1"
                    step="1"
                    value={qtyProduced}
                    onChange={(e) => setQtyProduced(e.target.value)}
                  />
                </Field>
              </div>

              <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF7F2] p-3.5">
                <p className="mb-2.5 text-xs font-bold tracking-wider text-[#44403C] uppercase">
                  Pemakaian Bahan Baku (Aktual)
                </p>
                {materials.length === 0 ? (
                  <p className="text-xs text-[#78716C]">Menu ini belum memiliki resep bahan baku.</p>
                ) : (
                  <div className="space-y-2.5">
                    {materials.map((row, idx) => {
                      const mat = materialMap.get(row.rawMaterialId);
                      const unit = mat ? unitMap.get(mat.unitId) : undefined;
                      const available = stockMap.get(row.rawMaterialId) ?? 0;
                      const needed = Number(row.qtyUsed) || 0;
                      const insufficient = needed > available;
                      return (
                        <div
                          key={row.rawMaterialId}
                          className={`rounded-lg border bg-white p-2.5 ${
                            insufficient ? 'border-red-300 bg-red-50/40' : 'border-[#E7E0D6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#1C1917]">
                              {mat?.name ?? row.rawMaterialId}
                            </span>
                            <span
                              className={`font-mono ${
                                insufficient ? 'font-bold text-red-700' : 'text-[#57534E]'
                              }`}
                            >
                              Tersedia: {formatQty(available, unit?.symbol)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            <Input
                              aria-label={`Pemakaian ${mat?.name ?? row.rawMaterialId}`}
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={row.qtyUsed}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMaterials((prev) =>
                                  prev.map((m, i) => (i === idx ? { ...m, qtyUsed: val } : m)),
                                );
                              }}
                              className="h-8 text-xs"
                            />
                            <span className="w-12 font-mono text-xs text-[#57534E]">
                              {unit?.symbol}
                            </span>
                          </div>
                          {insufficient && (
                            <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600">
                              <AlertTriangle className="h-3 w-3" />
                              Stok bahan tidak mencukupi
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <Field label="Catatan Batch" htmlFor="prd-notes">
                <Textarea
                  id="prd-notes"
                  rows={2}
                  placeholder="Contoh: Batch produksi pagi"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>

              <Button type="submit" className="w-full" disabled={produceMutation.isPending}>
                <Factory className="h-4 w-4" />
                Simpan Produksi
              </Button>
            </form>
          </Card>
        )}

        <div className={canCreate ? 'xl:col-span-7' : 'xl:col-span-12'}>
          <h2 className="mb-3 text-sm font-bold tracking-wider text-[#44403C] uppercase">
            Riwayat Produksi
          </h2>
          {productions.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat produksi"
              description="Catat batch produksi untuk menambahkan stok menu siap jual."
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EFE8DE] bg-[#FAF7F2] text-xs font-semibold text-[#57534E] uppercase">
                    <tr>
                      <th className="px-4 py-3">No. Produksi</th>
                      <th className="px-4 py-3">Cabang</th>
                      <th className="px-4 py-3">Menu &amp; Hasil</th>
                      <th className="px-4 py-3">Bahan Terpakai</th>
                      <th className="px-4 py-3">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]">
                    {productions.map((prd) => (
                      <tr key={prd.id} className="align-top hover:bg-[#FAF7F2]/60">
                        <td className="px-4 py-3 font-mono text-xs font-semibold">
                          {prd.productionNo}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {branchMap.get(prd.branchId)?.name ?? prd.branchId}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#1C1917]">
                            {menuMap.get(prd.menuId)?.name ?? prd.menuId}
                          </p>
                          <Badge tone="success" className="mt-1">
                            +{prd.qtyProduced} porsi
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <ul className="space-y-0.5 text-xs text-[#57534E]">
                            {prd.materials.map((m) => {
                              const mat = materialMap.get(m.rawMaterialId);
                              const unit = mat ? unitMap.get(mat.unitId) : undefined;
                              return (
                                <li key={m.id}>
                                  {mat?.name ?? m.rawMaterialId}: -{formatQty(m.qtyUsed, unit?.symbol)}
                                </li>
                              );
                            })}
                          </ul>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#78716C]">
                          {formatDateWIB(prd.producedAt, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
