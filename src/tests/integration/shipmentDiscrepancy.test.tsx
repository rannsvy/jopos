import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { inventoryApi, procurementApi, reportApi, resetMockDatabase } from '@/api';
import { useAuthStore } from '@/features/auth/authStore';
import { NextTestApp, setTestPathname } from '@/tests/testAppHarness';

describe('M3 Shipment & Discrepancy end-to-end integration', () => {
  beforeEach(() => {
    resetMockDatabase();
    useAuthStore.getState().setSession(null);
  });

  it('deducts 20 kg at Central, blocks confirmation without discrepancy note, records +18 kg & 2 kg discrepancy in Owner report', async () => {
    const user = userEvent.setup();

    // 1. Admin logs in and sends 20 kg Ikan Tenggiri (rm-ikan) to Cabang Ketintang
    await useAuthStore.getState().login({ username: 'admin', password: 'admin123' });

    const beforeCentralStocks = await inventoryApi.getRawStocks('br-pusat');
    const beforeCentralIkan = beforeCentralStocks.find((s) => s.rawMaterialId === 'rm-ikan')!.qtyOnHand;

    const beforeBranchStocks = await inventoryApi.getRawStocks('br-ketintang');
    const beforeBranchIkan = beforeBranchStocks.find((s) => s.rawMaterialId === 'rm-ikan')!.qtyOnHand;

    const createdShipment = await procurementApi.createShipment({
      toBranchId: 'br-ketintang',
      notes: 'Pengiriman uji 20 kg ikan tenggiri',
      items: [{ rawMaterialId: 'rm-ikan', qtySent: 20 }],
    });

    const afterCentralStocks = await inventoryApi.getRawStocks('br-pusat');
    const afterCentralIkan = afterCentralStocks.find((s) => s.rawMaterialId === 'rm-ikan')!.qtyOnHand;
    expect(afterCentralIkan).toBe(beforeCentralIkan - 20);

    // 2. Cashier Rungkut must be blocked from confirming Ketintang's shipment (Branch Isolation)
    await useAuthStore.getState().login({ username: 'kasir.rungkut', password: 'kasir123' });
    await expect(
      procurementApi.confirmShipment(createdShipment.id, {
        items: [{ shipmentItemId: createdShipment.items[0].id, qtyReceived: 20 }],
      }),
    ).rejects.toThrow(/cabangnya sendiri/i);

    // 3. Cashier Ketintang opens /procurement/receiving UI and confirms 18 kg
    await useAuthStore.getState().login({ username: 'kasir.ketintang', password: 'kasir123' });
    setTestPathname('/procurement/receiving');

    const { unmount } = render(<NextTestApp initialPath="/procurement/receiving" />);

    await waitFor(() => {
      expect(screen.getByText(createdShipment.shipmentNo)).toBeInTheDocument();
    });

    const confirmButtons = screen.getAllByRole('button', { name: /konfirmasi terima/i });
    await user.click(confirmButtons[0]);

    const qtyInput = await screen.findByLabelText(/qty diterima aktual/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '18');

    // Attempt submit without discrepancy note -> must reject
    await user.click(screen.getByRole('button', { name: /konfirmasi & tambah stok cabang/i }));
    await waitFor(() => {
      expect(screen.getByText(/catatan keterangan selisih wajib diisi/i)).toBeInTheDocument();
    });

    // Fill discrepancy note and submit
    const noteInput = screen.getByLabelText(/catatan keterangan selisih/i);
    await user.type(noteInput, '2 kg ikan rusak selama perjalanan');
    await user.click(screen.getByRole('button', { name: /konfirmasi & tambah stok cabang/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Verify Ketintang stock increased by 18 kg
    const afterBranchStocks = await inventoryApi.getRawStocks('br-ketintang');
    const afterBranchIkan = afterBranchStocks.find((s) => s.rawMaterialId === 'rm-ikan')!.qtyOnHand;
    expect(afterBranchIkan).toBe(beforeBranchIkan + 18);

    // 4. Owner audits Laporan Selisih Bahan and sees the exact 2 kg discrepancy
    unmount();
    await useAuthStore.getState().login({ username: 'pemilik', password: 'pemilik123' });
    const discrepancyReport = await reportApi.getDiscrepancyReport({ branchId: 'br-ketintang' });
    const row = discrepancyReport.rows.find((r) => r.shipmentNo === createdShipment.shipmentNo);

    expect(row).toBeDefined();
    expect(row!.qtySent).toBe(20);
    expect(row!.qtyReceived).toBe(18);
    expect(row!.discrepancyQty).toBe(2);
    expect(row!.discrepancyNote).toContain('2 kg ikan rusak');
  });
});
