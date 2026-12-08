'use client';

import { Search } from 'lucide-react';
import { Input, Select } from '@/components/ui/Primitives';

export type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export function MasterToolbar({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  placeholder = 'Cari nama atau kode...',
}: {
  search: string;
  onSearchChange: (val: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (val: StatusFilter) => void;
  placeholder?: string;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex-1 sm:max-w-sm">
        <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="pl-9"
        />
      </div>
      <div className="w-full sm:w-44">
        <Select
          aria-label="Filter status aktif"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value as StatusFilter)}
        >
          <option value="ALL">Semua Status</option>
          <option value="ACTIVE">Aktif</option>
          <option value="INACTIVE">Non-Aktif</option>
        </Select>
      </div>
    </div>
  );
}
