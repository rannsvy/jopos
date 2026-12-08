import { RoleGuard } from '@/features/auth/RouteGuards';
import { DiscrepancyReportPage } from '@/features/reports/DiscrepancyReportPage';

export default function Page() {
  return (
    <RoleGuard resource="reports">
      <DiscrepancyReportPage />
    </RoleGuard>
  );
}
