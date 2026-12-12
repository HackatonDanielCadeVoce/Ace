import { reportFilters, type ReportFilter } from "@/data/whatsapp-reports-demo";

interface ReportFilterBarProps {
  activeFilter: ReportFilter;
  onChange: (filter: ReportFilter) => void;
}

export function ReportFilterBar({
  activeFilter,
  onChange,
}: ReportFilterBarProps) {
  return (
    <nav aria-label="Filtrar relatos" className="report-filter-bar">
      {reportFilters.map((filter) => (
        <button
          aria-pressed={activeFilter === filter.id}
          className={`report-filter ${
            activeFilter === filter.id ? "report-filter-active" : ""
          }`.trim()}
          key={filter.id}
          onClick={() => onChange(filter.id)}
          type="button"
        >
          {filter.label} ({filter.count})
        </button>
      ))}
    </nav>
  );
}
