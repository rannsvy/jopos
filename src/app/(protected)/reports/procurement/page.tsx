import { RoleGuard } from '@/features/auth/RouteGuards';
import { ProcurementReportPage } from '@/features/reports/ProcurementReportPage';

export default function Page() {
  return (
    <RoleGuard resource="reports">
      <ProcurementReportPage />
    </RoleGuard>
  );
}
