import { RoleGuard } from '@/features/auth/RouteGuards';
import { SuppliersPage } from '@/features/master-data/SuppliersPage';

export default function Page() {
  return (
    <RoleGuard resource="master_suppliers">
      <SuppliersPage />
    </RoleGuard>
  );
}
