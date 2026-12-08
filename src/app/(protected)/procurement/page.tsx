'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { RoleGuard } from '@/features/auth/RouteGuards';

function ProcurementRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/procurement/purchases');
  }, [router]);
  return null;
}

export default function Page() {
  return (
    <RoleGuard resource="procurements">
      <ProcurementRedirect />
    </RoleGuard>
  );
}
