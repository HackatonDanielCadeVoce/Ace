interface FilterChipOption<Id extends string> {
  count?: number;
  id: Id;
  label: string;
}

interface FilterChipBarProps<Id extends string> {
  activeFilter: Id;
  ariaLabel: string;
  filters: readonly FilterChipOption<Id>[];
  onChange: (filter: Id) => void;
}

export function FilterChipBar<Id extends string>({
  activeFilter,
  ariaLabel,
  filters,
  onChange,
}: FilterChipBarProps<Id>) {
  return (
    <nav aria-label={ariaLabel} className="filter-chip-bar">
      {filters.map((filter) => (
        <button
          aria-pressed={activeFilter === filter.id}
          className={`filter-chip ${
            activeFilter === filter.id ? "filter-chip-active" : ""
          }`.trim()}
          key={filter.id}
          onClick={() => onChange(filter.id)}
          type="button"
        >
          {filter.label}
          {filter.count !== undefined ? ` (${filter.count})` : ""}
        </button>
      ))}
    </nav>
  );
}
