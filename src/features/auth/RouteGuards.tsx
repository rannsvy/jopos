'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { canAccess, type Action, type Resource } from '@/lib/permissions';
import { useAuthStore } from './authStore';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const router = useRouter();

  useEffect(() => {
    if (!session) {
      router.replace('/login');
    }
  }, [session, router]);

  if (!session) {
    return null;
  }

  return <>{children}</>;
}

export function RoleGuard({
  resource,
  action = 'read',
  children,
}: {
  resource: Resource;
  action?: Action;
  children: React.ReactNode;
}) {
  const session = useAuthStore((s) => s.session);
  const router = useRouter();
  const allowed = Boolean(session && canAccess(session.user.role, resource, action));

  useEffect(() => {
    if (!session) {
      router.replace('/login');
    } else if (!allowed) {
      router.replace('/unauthorized');
    }
  }, [session, allowed, router]);

  if (!session || !allowed) {
    return null;
  }

  return <>{children}</>;
}
