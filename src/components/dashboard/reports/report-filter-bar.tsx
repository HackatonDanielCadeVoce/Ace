import { reportFilters, type ReportFilter } from "@/data/whatsapp-reports-demo";

import { FilterChipBar } from "../filter-chip-bar";

interface ReportFilterBarProps {
  activeFilter: ReportFilter;
  onChange: (filter: ReportFilter) => void;
}

export function ReportFilterBar({
  activeFilter,
  onChange,
}: ReportFilterBarProps) {
  return (
    <FilterChipBar
      activeFilter={activeFilter}
      ariaLabel="Filtrar relatos"
      filters={reportFilters}
      onChange={onChange}
    />
  );
}
