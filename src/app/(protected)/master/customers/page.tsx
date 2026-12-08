import { RoleGuard } from '@/features/auth/RouteGuards';
import { CustomersPage } from '@/features/master-data/CustomersPage';

export default function Page() {
  return (
    <RoleGuard resource="master_customers">
      <CustomersPage />
    </RoleGuard>
  );
}
