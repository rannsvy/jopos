import { RoleGuard } from '@/features/auth/RouteGuards';
import { BulkOrderCreatePage } from '@/features/bulk-orders/BulkOrderCreatePage';

export default function Page() {
  return (
    <RoleGuard resource="bulk_orders" action="create">
      <BulkOrderCreatePage />
    </RoleGuard>
  );
}
