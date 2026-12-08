import { RoleGuard } from '@/features/auth/RouteGuards';
import { PosPage } from '@/features/pos/PosPage';

export default function Page() {
  return (
    <RoleGuard resource="pos">
      <PosPage />
    </RoleGuard>
  );
}
