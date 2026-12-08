'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/features/auth/authStore';
import { getDefaultRouteForRole } from '@/lib/permissions';

export default function RootPage() {
  const session = useAuthStore((s) => s.session);
  const router = useRouter();

  useEffect(() => {
    if (!session) {
      router.replace('/login');
    } else {
      router.replace(getDefaultRouteForRole(session.user.role));
    }
  }, [session, router]);

  return null;
}
