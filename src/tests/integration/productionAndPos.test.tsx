import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { inventoryApi, resetMockDatabase } from '@/api';
import { useAuthStore } from '@/features/auth/authStore';
import { usePosStore } from '@/features/pos/posStore';
import { NextTestApp, setTestPathname } from '@/tests/testAppHarness';

describe('M4 Production & M6 POS Retail integration flow', () => {
  beforeEach(() => {
    resetMockDatabase();
    useAuthStore.getState().setSession(null);
    usePosStore.getState().clearCart();
  });

  it('deducts raw materials & adds menu stock on production, rejects insufficient raw materials atomically', async () => {
    await useAuthStore.getState().login({ username: 'kasir.ketintang', password: 'kasir123' });

    const beforeRaw = await inventoryApi.getRawStocks('br-ketintang');
    const beforeIkan = beforeRaw.find((s) => s.rawMaterialId === 'rm-ikan')!.qtyOnHand;
    const beforeMenu = await inventoryApi.getMenuStocks('br-ketintang');
    const beforeKapalSelam = beforeMenu.find((s) => s.menuId === 'mn-kapalselam')!.qtyOnHand;

    await inventoryApi.createProduction({
      branchId: 'br-ketintang',
      menuId: 'mn-kapalselam',
      qtyProduced: 10,
      notes: 'Uji produksi 10 porsi',
      materials: [
        { rawMaterialId: 'rm-ikan', qtyUsed: 1.5 },
        { rawMaterialId: 'rm-tapioka', qtyUsed: 1.2 },
        { rawMaterialId: 'rm-telur', qtyUsed: 10 },
      ],
    });

    const afterRaw = await inventoryApi.getRawStocks('br-ketintang');
    const afterIkan = afterRaw.find((s) => s.rawMaterialId === 'rm-ikan')!.qtyOnHand;
    const afterMenu = await inventoryApi.getMenuStocks('br-ketintang');
    const afterKapalSelam = afterMenu.find((s) => s.menuId === 'mn-kapalselam')!.qtyOnHand;

    expect(afterIkan).toBe(beforeIkan - 1.5);
    expect(afterKapalSelam).toBe(beforeKapalSelam + 10);

    await expect(
      inventoryApi.createProduction({
        branchId: 'br-ketintang',
        menuId: 'mn-kapalselam',
        qtyProduced: 500,
        notes: 'Over capacity',
        materials: [{ rawMaterialId: 'rm-ikan', qtyUsed: 999 }],
      }),
    ).rejects.toThrow(/tidak mencukupi/i);

    const unchangedMenu = await inventoryApi.getMenuStocks('br-ketintang');
    expect(unchangedMenu.find((s) => s.menuId === 'mn-kapalselam')!.qtyOnHand).toBe(afterKapalSelam);
  });

  it('checks out POS cart, deducts menu stock by 5, and renders receipt with accurate total & change', async () => {
    const user = userEvent.setup();
    await useAuthStore.getState().login({ username: 'kasir.ketintang', password: 'kasir123' });

    const beforeMenu = await inventoryApi.getMenuStocks('br-ketintang');
    const beforeKapalSelam = beforeMenu.find((s) => s.menuId === 'mn-kapalselam')!.qtyOnHand;

    setTestPathname('/pos');
    render(<NextTestApp initialPath="/pos" />);

    const kapalSelamBtn = await screen.findByRole('button', { name: /pempek kapal selam besar/i });
    for (let i = 0; i < 5; i += 1) {
      await user.click(kapalSelamBtn);
    }

    expect(screen.getByTestId('pos-total')).toHaveTextContent('Rp110.000');

    const submitBtn = screen.getByRole('button', { name: /bayar & simpan/i });
    expect(submitBtn).toBeDisabled();

    const paidInput = screen.getByLabelText(/uang bayar/i);
    await user.type(paidInput, '150000');

    expect(screen.getByTestId('pos-change')).toHaveTextContent('Rp40.000');
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);

    const receipt = await screen.findByTestId('pos-receipt');
    expect(receipt).toHaveTextContent('Rp110.000');
    expect(receipt).toHaveTextContent('Rp150.000');
    expect(receipt).toHaveTextContent('Rp40.000');

    const afterMenu = await inventoryApi.getMenuStocks('br-ketintang');
    expect(afterMenu.find((s) => s.menuId === 'mn-kapalselam')!.qtyOnHand).toBe(
      beforeKapalSelam - 5,
    );
  });
});
