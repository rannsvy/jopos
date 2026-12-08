'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { inventoryApi, masterDataApi, posApi } from '@/api';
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
} from '@/components/ui/Primitives';
import { notify } from '@/components/ui/ToastStore';
import { useAuthStore } from '@/features/auth/authStore';
import { calculatePosTotal } from '@/lib/calculations';
import { formatIDR } from '@/lib/formatters';
import { canAccess } from '@/lib/permissions';
import type { PaymentMethod, SalesTransaction } from '@/types/domain';
import { usePosStore } from './posStore';
import { ReceiptPreview } from './ReceiptPreview';

export function PosPage() {
  const session = useAuthStore((s) => s.session!);
  const canCheckout = canAccess(session.user.role, 'pos', 'create');
  const queryClient = useQueryClient();

  const { items: cart, addItem, increment, decrement, removeItem, clearCart } = usePosStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'UNPAID'>('PAID');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<SalesTransaction | null>(null);

  const { data: menus = [] } = useQuery({
    queryKey: ['master', 'menus'],
    queryFn: () => masterDataApi.getMenus(),
  });
  const { data: menuStocks = [] } = useQuery({
    queryKey: ['inventory', 'menu-stocks', session.user.branchId],
    queryFn: () => inventoryApi.getMenuStocks(session.user.branchId),
  });

  const menuMap = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);
  const stockMap = useMemo(
    () => new Map(menuStocks.map((s) => [s.menuId, s.qtyOnHand])),
    [menuStocks],
  );

  const activeMenus = useMemo(() => menus.filter((m) => m.isActive), [menus]);
  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(activeMenus.map((m) => m.category)))],
    [activeMenus],
  );

  const filteredMenus = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeMenus.filter((m) => {
      if (selectedCategory !== 'ALL' && m.category !== selectedCategory) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.sku.toLowerCase().includes(q);
    });
  }, [activeMenus, search, selectedCategory]);

  const totalAmount = useMemo(
    () => calculatePosTotal(cart.map((c) => ({ qty: c.qty, unitPrice: c.unitPrice }))),
    [cart],
  );

  const parsedPaid = Number(amountPaidInput) || 0;
  const isInsufficient = paymentStatus === 'PAID' && parsedPaid < totalAmount;
  const changeAmount =
    paymentStatus === 'PAID' && parsedPaid >= totalAmount ? parsedPaid - totalAmount : 0;

  const canSubmit = canCheckout && cart.length > 0 && !isInsufficient;

  const checkoutMutation = useMutation({
    mutationFn: () =>
      posApi.createSale({
        branchId: session.user.branchId,
        paymentMethod,
        paymentStatus,
        amountPaid: paymentStatus === 'UNPAID' ? 0 : parsedPaid,
        items: cart.map((c) => ({ menuId: c.menuId, qty: c.qty })),
      }),
    onSuccess: (sale) => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['pos'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      clearCart();
      setAmountPaidInput('');
      setCheckoutError(null);
      setCompletedSale(sale);
      notify(`Transaksi ${sale.receiptNo} berhasil disimpan`, 'success');
    },
    onError: (err) => setCheckoutError(err instanceof Error ? err.message : 'Transaksi gagal'),
  });

  return (
    <div>
      <PageHeader
        title="Kasir Retail (POS)"
        subtitle={`Penjualan langsung cabang ${session.branch.name}. Stok menu otomatis berkurang saat checkout.`}
      />

      {!canCheckout && (
        <div className="mb-5">
          <AlertBanner
            tone="info"
            title="Mode Baca Saja"
            message="Transaksi kasir POS hanya dapat dieksekusi oleh akun Kasir Cabang (CASHIER)."
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Menu Catalog */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
              <Input
                placeholder="Cari menu pempek atau SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <Button
                  key={cat}
                  size="sm"
                  variant={selectedCategory === cat ? 'primary' : 'secondary'}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat === 'ALL' ? 'Semua' : cat}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMenus.map((menu) => {
              const available = stockMap.get(menu.id) ?? 0;
              const inCart = cart.find((c) => c.menuId === menu.id)?.qty ?? 0;
              const outOfStock = available <= 0;
              const maxedOut = inCart >= available;

              return (
                <button
                  key={menu.id}
                  type="button"
                  disabled={!canCheckout || outOfStock || maxedOut}
                  onClick={() =>
                    addItem({
                      menuId: menu.id,
                      name: menu.name,
                      unitPrice: menu.sellingPrice,
                      maxStock: available,
                    })
                  }
                  className={`pressable flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                    outOfStock
                      ? 'cursor-not-allowed border-[#E7E0D6] bg-stone-100/80 opacity-60'
                      : 'cursor-pointer border-[#E7E0D6] bg-white hover:border-[#9A3412]/50 hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-[#78716C]">
                        {menu.sku}
                      </span>
                      <Badge tone={outOfStock ? 'danger' : available <= 10 ? 'warning' : 'success'}>
                        Stok: {available}
                      </Badge>
                    </div>
                    <p className="mt-2 font-semibold text-[#1C1917]">{menu.name}</p>
                    <p className="text-xs text-[#78716C]">{menu.category}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F3EDE3] pt-3">
                    <span className="font-mono text-sm font-bold text-[#9A3412] tabular-nums">
                      {formatIDR(menu.sellingPrice)}
                    </span>
                    {inCart > 0 && <Badge tone="cuko">{inCart} di keranjang</Badge>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Cart & Payment Panel */}
        <Card className="flex h-fit flex-col p-5 lg:sticky lg:top-20 lg:col-span-5 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-[#EFE8DE] pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#9A3412]" />
              <h2 className="font-display text-base font-bold text-[#1C1917]">Keranjang Belanja</h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          {checkoutError && (
            <div className="mt-3">
              <AlertBanner tone="error" message={checkoutError} />
            </div>
          )}

          <div className="my-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#78716C]">
                Klik menu di sebelah kiri untuk menambahkan ke keranjang.
              </p>
            ) : (
              cart.map((item) => (
                <div
                  key={item.menuId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE8DE] bg-[#FAF7F2]/70 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">{item.name}</p>
                    <p className="font-mono text-[11px] text-[#78716C]">
                      {formatIDR(item.unitPrice)} &times; {item.qty} ={' '}
                      <strong className="text-[#1C1917]">
                        {formatIDR(item.unitPrice * item.qty)}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Kurangi ${item.name}`}
                      onClick={() => decrement(item.menuId)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DDD4C6] bg-white hover:bg-stone-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-bold tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tambah ${item.name}`}
                      disabled={item.qty >= item.maxStock}
                      onClick={() => increment(item.menuId)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DDD4C6] bg-white hover:bg-stone-100 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${item.name}`}
                      onClick={() => removeItem(item.menuId)}
                      className="ml-1 rounded-lg p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 border-t border-[#EFE8DE] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#57534E]">Total Harga</span>
              <span
                data-testid="pos-total"
                className="font-mono text-xl font-bold text-[#9A3412] tabular-nums"
              >
                {formatIDR(totalAmount)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Metode Bayar" htmlFor="pos-method">
                <Select
                  id="pos-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                >
                  <option value="CASH">CASH</option>
                  <option value="TRANSFER">TRANSFER</option>
                  <option value="QRIS_MANUAL">QRIS_MANUAL</option>
                </Select>
              </Field>
              <Field label="Status Bayar" htmlFor="pos-status">
                <Select
                  id="pos-status"
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as 'PAID' | 'UNPAID')}
                >
                  <option value="PAID">PAID (Lunas)</option>
                  <option value="UNPAID">UNPAID (Belum)</option>
                </Select>
              </Field>
            </div>

            {paymentStatus === 'PAID' && (
              <>
                <Field
                  label="Uang Bayar (IDR)"
                  htmlFor="pos-amount-paid"
                  error={
                    cart.length > 0 && amountPaidInput !== '' && isInsufficient
                      ? 'Uang bayar kurang dari total belanja'
                      : undefined
                  }
                >
                  <Input
                    id="pos-amount-paid"
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Masukkan nominal bayar"
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                  />
                </Field>

                {totalAmount > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {[totalAmount, 50000, 100000].map((preset) => (
                      <Button
                        key={preset}
                        size="sm"
                        variant="subtle"
                        onClick={() => setAmountPaidInput(String(preset))}
                      >
                        {preset === totalAmount ? 'Uang Pas' : formatIDR(preset)}
                      </Button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[#57534E]">Kembalian</span>
                  <span
                    data-testid="pos-change"
                    className="font-mono text-base font-bold text-emerald-700 tabular-nums"
                  >
                    {formatIDR(changeAmount)}
                  </span>
                </div>
              </>
            )}

            <Button
              size="lg"
              className="w-full"
              disabled={!canSubmit || checkoutMutation.isPending}
              onClick={() => checkoutMutation.mutate()}
            >
              Bayar &amp; Simpan
            </Button>
          </div>
        </Card>
      </div>

      <Modal
        open={Boolean(completedSale)}
        onClose={() => setCompletedSale(null)}
        title="Struk Transaksi Penjualan"
        subtitle="Transaksi selesai dan stok menu telah diperbarui."
      >
        {completedSale && (
          <ReceiptPreview
            sale={completedSale}
            branch={session.branch}
            cashierName={session.user.employeeName}
            menuMap={menuMap}
          />
        )}
      </Modal>
    </div>
  );
}
