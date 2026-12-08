import { RoleGuard } from '@/features/auth/RouteGuards';
import { SalesReportPage } from '@/features/reports/SalesReportPage';

export default function Page() {
  return (
    <RoleGuard resource="reports">
      <SalesReportPage />
    </RoleGuard>
  );
}
