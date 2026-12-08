import { RoleGuard } from '@/features/auth/RouteGuards';
import { BranchesPage } from '@/features/master-data/BranchesPage';

export default function Page() {
  return (
    <RoleGuard resource="master_branches">
      <BranchesPage />
    </RoleGuard>
  );
}
