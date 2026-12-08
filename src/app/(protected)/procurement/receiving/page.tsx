import { RoleGuard } from '@/features/auth/RouteGuards';
import { ReceivingPage } from '@/features/procurement/ReceivingPage';

export default function Page() {
  return (
    <RoleGuard resource="receiving">
      <ReceivingPage />
    </RoleGuard>
  );
}
