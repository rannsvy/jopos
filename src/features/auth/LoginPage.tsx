'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { ChefHat, KeyRound, Lock, ShieldCheck, User as UserIcon } from 'lucide-react';
import { AlertBanner, Button, Field, Input } from '@/components/ui/Primitives';
import { getDefaultRouteForRole } from '@/lib/permissions';
import { useAuthStore } from './authStore';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Pemilik (Owner)', username: 'pemilik', password: 'pemilik123', branch: 'Semua Cabang' },
  { label: 'Admin Pusat', username: 'admin', password: 'admin123', branch: 'Pusat Darmo' },
  { label: 'Kasir Ketintang', username: 'kasir.ketintang', password: 'kasir123', branch: 'Cabang Ketintang' },
  { label: 'Kasir Rungkut', username: 'kasir.rungkut', password: 'kasir123', branch: 'Cabang Rungkut' },
];

export function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const session = await login(values);
      router.replace(getDefaultRouteForRole(session.user.role));
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Username atau kata sandi salah');
    }
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Editorial Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#29120A] px-8 py-10 text-[#FAF7F2] lg:w-[46%] lg:px-14 lg:py-14">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #EA580C 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #D97706 0%, transparent 70%)' }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#9A3412] text-white shadow-lg">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-xl font-bold tracking-tight">JoPOS</p>
            <p className="text-xs text-[#E7D7C9]/80">RM Pempek Dapur&apos;e Mamiku</p>
          </div>
        </div>

        <div className="relative z-10 my-10 max-w-md lg:my-0">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#F59E0B] uppercase">
            Sistem Operasional Multi-Cabang
          </p>
          <h1 className="font-display mt-3 text-3xl leading-[1.12] font-bold sm:text-4xl">
            Kendali bahan baku, produksi pempek, dan kasir dalam satu alur.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#E7D7C9]/80">
            Pengadaan Pusat, pengiriman antar cabang dengan audit selisih otomatis, produksi berbasis resep, pemesanan partai besar, hingga POS retail siap cetak struk.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
            <div>
              <p className="font-mono text-lg font-semibold text-white">3 Cabang</p>
              <p className="text-[11px] text-[#E7D7C9]/70">Pusat &amp; Outlet</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white">RBAC</p>
              <p className="text-[11px] text-[#E7D7C9]/70">Isolasi Cabang</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white">Audit 100%</p>
              <p className="text-[11px] text-[#E7D7C9]/70">Mutasi &amp; Selisih</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#E7D7C9]/60">
          Kelompok 3 &middot; Teknik Informatika UNESA &middot; JoPOS v1.0
        </p>
      </aside>

      {/* Right Login Card */}
      <main className="flex flex-1 items-center justify-center bg-[#FAF7F2] px-6 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="rounded-3xl border border-[#E7E0D6] bg-white p-7 shadow-[0_8px_30px_rgba(28,25,23,0.06)] sm:p-9">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2EC] px-3 py-1 text-xs font-semibold text-[#9A3412]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Autentikasi Pegawai
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold text-[#1C1917]">
                Masuk ke JoPOS
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Gunakan akun pegawai yang terdaftar untuk mengakses outlet Anda.
              </p>
            </div>

            {serverError && (
              <div className="mb-4">
                <AlertBanner tone="error" message={serverError} />
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Field label="Username" htmlFor="username" error={errors.username?.message} required>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
                  <Input
                    id="username"
                    autoComplete="username"
                    placeholder="Masukkan username"
                    className="pl-9"
                    {...register('username')}
                  />
                </div>
              </Field>

              <Field label="Kata Sandi" htmlFor="password" error={errors.password?.message} required>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    className="pl-9"
                    {...register('password')}
                  />
                </div>
              </Field>

              <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}
              </Button>
            </form>

            {process.env.NEXT_PUBLIC_API_MODE !== 'api' && (
              <div className="mt-6 border-t border-[#EFE8DE] pt-5">
                <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#78716C] uppercase">
                  <KeyRound className="h-3.5 w-3.5" />
                  Akun Uji Cepat (Mode Mock Lokal)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() => {
                        setValue('username', acc.username);
                        setValue('password', acc.password);
                        setServerError(null);
                      }}
                      className="pressable rounded-xl border border-[#E7E0D6] bg-[#FAF7F2] px-3 py-2 text-left transition-colors hover:border-[#9A3412]/40 hover:bg-[#FEF2EC]"
                    >
                      <p className="text-xs font-semibold text-[#1C1917]">{acc.label}</p>
                      <p className="font-mono text-[11px] text-[#78716C]">{acc.username}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
