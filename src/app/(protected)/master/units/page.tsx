import { RoleGuard } from '@/features/auth/RouteGuards';
import { UnitsPage } from '@/features/master-data/UnitsPage';

export default function Page() {
  return (
    <RoleGuard resource="master_units">
      <UnitsPage />
    </RoleGuard>
  );
}
