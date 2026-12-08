import { RoleGuard } from '@/features/auth/RouteGuards';
import { StockReportPage } from '@/features/reports/StockReportPage';

export default function Page() {
  return (
    <RoleGuard resource="reports">
      <StockReportPage />
    </RoleGuard>
  );
}
