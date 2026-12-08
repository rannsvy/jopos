import { Suspense } from 'react';
import { RoleGuard } from '@/features/auth/RouteGuards';
import { BulkOrderDetailPage } from '@/features/bulk-orders/BulkOrderDetailPage';

export default function Page() {
  return (
    <RoleGuard resource="bulk_orders">
      <Suspense fallback={null}>
        <BulkOrderDetailPage />
      </Suspense>
    </RoleGuard>
  );
}
