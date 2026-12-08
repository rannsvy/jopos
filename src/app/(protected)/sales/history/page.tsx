import { RoleGuard } from '@/features/auth/RouteGuards';
import { SalesHistoryPage } from '@/features/pos/SalesHistoryPage';

export default function Page() {
  return (
    <RoleGuard resource="pos">
      <SalesHistoryPage />
    </RoleGuard>
  );
}
