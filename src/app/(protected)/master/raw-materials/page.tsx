import { RoleGuard } from '@/features/auth/RouteGuards';
import { RawMaterialsPage } from '@/features/master-data/RawMaterialsPage';

export default function Page() {
  return (
    <RoleGuard resource="master_raw_materials">
      <RawMaterialsPage />
    </RoleGuard>
  );
}
