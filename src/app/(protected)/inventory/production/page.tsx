import { RoleGuard } from '@/features/auth/RouteGuards';
import { ProductionPage } from '@/features/inventory/ProductionPage';

export default function Page() {
  return (
    <RoleGuard resource="production">
      <ProductionPage />
    </RoleGuard>
  );
}
