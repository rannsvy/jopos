import { RoleGuard } from '@/features/auth/RouteGuards';
import { StocksPage } from '@/features/inventory/StocksPage';

export default function Page() {
  return (
    <RoleGuard resource="inventory">
      <StocksPage />
    </RoleGuard>
  );
}
