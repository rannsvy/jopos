'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Trash2, UserPlus } from 'lucide-react';
import { masterDataApi, orderApi } from '@/api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { calculateLineSubtotal, calculatePosTotal, derivePaymentStatus } from '@/lib/calculations';
import { formatIDR, getTodayWIBDateInput } from '@/lib/formatters';

const createOrderSchema = z.object({
  customerId: z.string().min(1, 'Pelanggan wajib dipilih'),
  branchId: z.string().min(1, 'Cabang pelaksana wajib dipilih'),
  pickupDate: z.string().min(1, 'Tanggal pengambilan wajib diisi'),
  paymentMethod: z.enum(['CASH', 'TRANSFER', 'QRIS_MANUAL']),
  paidAmount: z.coerce.number().min(0, 'Nominal bayar tidak boleh negatif'),
  notes: z.string(),
  items: z
    .array(
      z.object({
        menuId: z.string().min(1, 'Pilih menu'),
        qty: z.coerce.number().int().positive('Qty minimal 1'),
      }),
    )
    .min(1, 'Minimal 1 menu dipesan'),
});

type CreateOrderValues = z.infer<typeof createOrderSchema>;

export function BulkOrderCreatePage() {
  const session = useAuthStore((s) => s.session!);
  const isCashier = session.user.role === 'CASHIER';
  const router = useRouter();
  const queryClient = useQueryClient();

  const [formError, setFormError] = useState<string | null>(null);
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');

  const { data: customers = [] } = useQuery({
    queryKey: ['master', 'customers'],
    queryFn: () => masterDataApi.getCustomers(),
  });
  const { data: branches = [] } = useQuery({
    queryKey: ['master', 'branches'],
    queryFn: () => masterDataApi.getBranches(),
  });
  const { data: menus = [] } = useQuery({
    queryKey: ['master', 'menus'],
    queryFn: () => masterDataApi.getMenus(),
  });

  const activeMenus = useMemo(() => menus.filter((m) => m.isActive), [menus]);
  const menuMap = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);

  const {
    register,
    control,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateOrderValues>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: {
      customerId: customers[0]?.id ?? '',
      branchId: session.user.branchId,
      pickupDate: getTodayWIBDateInput(),
      paymentMethod: 'TRANSFER',
      paidAmount: 0,
      notes: '',
      items: [{ menuId: activeMenus[0]?.id ?? '', qty: 20 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const watchedItems = watch('items');
  const watchedPaid = Number(watch('paidAmount')) || 0;

  const grandTotal = useMemo(() => {
    return calculatePosTotal(
      (watchedItems ?? []).map((item) => ({
        qty: Number(item.qty) || 0,
        unitPrice: menuMap.get(item.menuId)?.sellingPrice ?? 0,
      })),
    );
  }, [watchedItems, menuMap]);

  const previewPaymentStatus = derivePaymentStatus(grandTotal, watchedPaid);

  const createCustomerMutation = useMutation({
    mutationFn: () =>
      masterDataApi.createCustomer({
        name: newCustName,
        phone: newCustPhone,
        address: newCustAddress,
        notes: 'Dibuat dari form pesanan partai besar',
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['master', 'customers'] });
      setValue('customerId', created.id);
      setQuickCustOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      notify(`Pelanggan "${created.name}" ditambahkan`, 'success');
    },
    onError: (err) => notify(err instanceof Error ? err.message : 'Gagal menambah pelanggan', 'error'),
  });

  const createOrderMutation = useMutation({
    mutationFn: (values: CreateOrderValues) => orderApi.createBulkOrder(values),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      notify(`Pesanan ${created.orderNo} berhasil dibuat`, 'success');
      router.push(`/orders/${created.id}`);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Gagal membuat pesanan'),
  });

  return (
    <div>
      <PageHeader
        title="Buat Pesanan Partai Besar"
        subtitle="Catat pesanan acara/katering baru dengan nominal DP atau pelunasan langsung."
        actions={
          <Button variant="secondary" onClick={() => router.push('/orders')}>
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Button>
        }
      />

      <Card className="max-w-3xl p-6">
        {formError && (
          <div className="mb-4">
            <AlertBanner tone="error" message={formError} />
          </div>
        )}

        <form onSubmit={handleSubmit((v) => createOrderMutation.mutate(v))} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="ord-cust" className="text-xs font-semibold text-[#44403C]">
                  Pelanggan <span className="text-red-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setQuickCustOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
                >
                  <UserPlus className="h-3 w-3" />
                  Pelanggan Baru
                </button>
              </div>
              <Select id="ord-cust" {...register('customerId')}>
                <option value="">-- Pilih Pelanggan --</option>
                {customers
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
              </Select>
              {errors.customerId?.message && (
                <p className="mt-1 text-xs text-red-600">{errors.customerId.message}</p>
              )}
            </div>

            <Field
              label="Cabang Pelaksana"
              htmlFor="ord-branch"
              error={errors.branchId?.message}
              required
            >
              <Select id="ord-branch" disabled={isCashier} {...register('branchId')}>
                {branches
                  .filter((b) => b.isActive)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field
              label="Tanggal Pengambilan"
              htmlFor="ord-pickup"
              error={errors.pickupDate?.message}
              required
            >
              <Input id="ord-pickup" type="date" {...register('pickupDate')} />
            </Field>
            <Field label="Metode Bayar" htmlFor="ord-method" required>
              <Select id="ord-method" {...register('paymentMethod')}>
                <option value="CASH">Tunai (CASH)</option>
                <option value="TRANSFER">Transfer Bank</option>
                <option value="QRIS_MANUAL">QRIS Manual</option>
              </Select>
            </Field>
            <Field
              label="Nominal DP / Pelunasan"
              htmlFor="ord-paid"
              error={errors.paidAmount?.message}
            >
              <Input id="ord-paid" type="number" step="5000" min="0" {...register('paidAmount')} />
            </Field>
          </div>

          <div className="rounded-xl border border-[#E7E0D6] bg-[#FAF7F2]/80 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-[#44403C] uppercase">
                Daftar Menu Dipesan
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => append({ menuId: activeMenus[0]?.id ?? '', qty: 10 })}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Menu
              </Button>
            </div>
            <div className="space-y-2.5">
              {fields.map((field, idx) => {
                const selectedMenu = menuMap.get(watchedItems?.[idx]?.menuId ?? '');
                const qty = Number(watchedItems?.[idx]?.qty) || 0;
                const sub = selectedMenu ? calculateLineSubtotal(qty, selectedMenu.sellingPrice) : 0;
                return (
                  <div key={field.id} className="grid grid-cols-12 items-center gap-2">
                    <div className="col-span-6">
                      <Select {...register(`items.${idx}.menuId`)}>
                        <option value="">-- Pilih Menu --</option>
                        {activeMenus.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({formatIDR(m.sellingPrice)})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="Qty"
                        {...register(`items.${idx}.qty`)}
                      />
                    </div>
                    <div className="col-span-3 flex items-center justify-end gap-1.5">
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        {formatIDR(sub)}
                      </span>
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
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E0D6] pt-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#57534E]">Status Pembayaran:</span>
                <Badge
                  tone={
                    previewPaymentStatus === 'PAID'
                      ? 'success'
                      : previewPaymentStatus === 'PARTIAL'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {previewPaymentStatus}
                </Badge>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#57534E]">Total Pesanan</p>
                <p className="font-mono text-lg font-bold text-[#9A3412] tabular-nums">
                  {formatIDR(grandTotal)}
                </p>
              </div>
            </div>
          </div>

          <Field label="Catatan Pesanan" htmlFor="ord-notes">
            <Textarea
              id="ord-notes"
              rows={2}
              placeholder="Permintaan kemasan, jam pengambilan, dsb."
              {...register('notes')}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => router.push('/orders')}>
              Batal
            </Button>
            <Button type="submit" disabled={createOrderMutation.isPending}>
              Simpan Pesanan Partai Besar
            </Button>
          </div>
        </form>
      </Card>

      <Modal
        open={quickCustOpen}
        onClose={() => setQuickCustOpen(false)}
        title="Tambah Pelanggan Cepat"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCustomerMutation.mutate();
          }}
          className="space-y-4"
        >
          <Field label="Nama Pelanggan" htmlFor="qc-name" required>
            <Input
              id="qc-name"
              value={newCustName}
              onChange={(e) => setNewCustName(e.target.value)}
              required
            />
          </Field>
          <Field label="No. Telepon" htmlFor="qc-phone" required>
            <Input
              id="qc-phone"
              value={newCustPhone}
              onChange={(e) => setNewCustPhone(e.target.value)}
              required
            />
          </Field>
          <Field label="Alamat" htmlFor="qc-addr" required>
            <Textarea
              id="qc-addr"
              rows={2}
              value={newCustAddress}
              onChange={(e) => setNewCustAddress(e.target.value)}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setQuickCustOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={createCustomerMutation.isPending}>
              Simpan Pelanggan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
