import { reportFilters, type ReportFilter } from "@/data/whatsapp-reports-demo";

import { FilterChipBar } from "../filter-chip-bar";

interface ReportFilterBarProps {
  activeFilter: ReportFilter;
  counts?: Record<ReportFilter, number>;
  onChange: (filter: ReportFilter) => void;
}

export function ReportFilterBar({
  activeFilter,
  counts,
  onChange,
}: ReportFilterBarProps) {
  const filters = counts
    ? reportFilters.map((filter) => ({
        ...filter,
        count: counts[filter.id] ?? 0,
      }))
    : reportFilters;

  return (
    <FilterChipBar
      activeFilter={activeFilter}
      ariaLabel="Filtrar relatos"
      filters={filters}
      onChange={onChange}
    />
  );
}
