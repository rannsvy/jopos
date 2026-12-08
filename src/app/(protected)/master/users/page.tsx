import { RoleGuard } from '@/features/auth/RouteGuards';
import { UsersPage } from '@/features/master-data/UsersPage';

export default function Page() {
  return (
    <RoleGuard resource="master_users">
      <UsersPage />
    </RoleGuard>
  );
}
