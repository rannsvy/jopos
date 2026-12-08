import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetMockDatabase } from '@/api';
import { useAuthStore } from '@/features/auth/authStore';
import { NextTestApp, setTestPathname } from '@/tests/testAppHarness';

function renderAt(path: string) {
  setTestPathname(path);
  return render(<NextTestApp initialPath={path} />);
}

describe('M1 Auth & RBAC integration flow', () => {
  beforeEach(() => {
    resetMockDatabase();
    useAuthStore.getState().setSession(null);
  });

  it('redirects CASHIER to /pos on valid login and blocks /procurement -> /unauthorized', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAt('/login');

    await user.type(screen.getByLabelText(/username/i), 'kasir.ketintang');
    await user.type(screen.getByLabelText(/kata sandi/i), 'kasir123');
    await user.click(screen.getByRole('button', { name: /masuk ke sistem/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /kasir retail/i })).toBeInTheDocument();
    });

    unmount();
    renderAt('/procurement');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /akses tidak diizinkan/i })).toBeInTheDocument();
    });
  });

  it('shows generic error on wrong password or SQL injection payload', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(screen.getByLabelText(/username/i), "' OR '1'='1");
    await user.type(screen.getByLabelText(/kata sandi/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /masuk ke sistem/i }));

    await waitFor(() => {
      expect(screen.getByText(/username atau kata sandi salah/i)).toBeInTheDocument();
    });
  });

  it('rejects inactive user account login', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(screen.getByLabelText(/username/i), 'kasir.nonaktif');
    await user.type(screen.getByLabelText(/kata sandi/i), 'kasir123');
    await user.click(screen.getByRole('button', { name: /masuk ke sistem/i }));

    await waitFor(() => {
      expect(screen.getByText(/non-aktif/i)).toBeInTheDocument();
    });
  });
});
