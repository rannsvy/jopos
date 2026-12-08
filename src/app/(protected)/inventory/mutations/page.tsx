import { RoleGuard } from '@/features/auth/RouteGuards';
import { MutationsPage } from '@/features/inventory/MutationsPage';

export default function Page() {
  return (
    <RoleGuard resource="inventory">
      <MutationsPage />
    </RoleGuard>
  );
}
