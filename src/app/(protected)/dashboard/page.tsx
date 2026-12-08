import { RoleGuard } from '@/features/auth/RouteGuards';
import { DashboardPage } from '@/features/dashboard/DashboardPage';

export default function Page() {
  return (
    <RoleGuard resource="dashboard">
      <DashboardPage />
    </RoleGuard>
  );
}
