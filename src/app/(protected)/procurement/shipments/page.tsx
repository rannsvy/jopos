import { RoleGuard } from '@/features/auth/RouteGuards';
import { ShipmentsPage } from '@/features/procurement/ShipmentsPage';

export default function Page() {
  return (
    <RoleGuard resource="shipments">
      <ShipmentsPage />
    </RoleGuard>
  );
}
