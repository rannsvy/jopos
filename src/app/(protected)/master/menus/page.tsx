import { RoleGuard } from '@/features/auth/RouteGuards';
import { MenusPage } from '@/features/master-data/MenusPage';

export default function Page() {
  return (
    <RoleGuard resource="master_menus">
      <MenusPage />
    </RoleGuard>
  );
}
