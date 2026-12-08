import { RoleGuard } from '@/features/auth/RouteGuards';
import { BulkOrdersListPage } from '@/features/bulk-orders/BulkOrdersListPage';

export default function Page() {
  return (
    <RoleGuard resource="bulk_orders">
      <BulkOrdersListPage />
    </RoleGuard>
  );
}
