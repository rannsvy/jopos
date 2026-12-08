'use client';

import { ShieldAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button, Card } from '@/components/ui/Primitives';
import { getDefaultRouteForRole } from '@/lib/permissions';
import { useAuthStore } from './authStore';

export function UnauthorizedPage() {
  const router = useRouter();
  const session = useAuthStore((s) => s.session);

  const fallbackRoute = session ? getDefaultRouteForRole(session.user.role) : '/login';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] p-6">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-2xl font-bold text-[#1C1917]">
          Akses Tidak Diizinkan
        </h1>
        <p className="mt-2 text-sm text-[#57534E]">
          Peran akun Anda ({session?.user.role ?? 'Tamu'}) tidak memiliki izin untuk membuka halaman ini.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => router.replace(fallbackRoute)}>
            Kembali ke Halaman Utama
          </Button>
        </div>
      </Card>
    </div>
  );
}
