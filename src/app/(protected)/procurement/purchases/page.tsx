import { RoleGuard } from '@/features/auth/RouteGuards';
import { PurchasesPage } from '@/features/procurement/PurchasesPage';

export default function Page() {
  return (
    <RoleGuard resource="procurements">
      <PurchasesPage />
    </RoleGuard>
  );
}
