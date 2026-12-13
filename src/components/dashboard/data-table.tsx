import type { ReactNode } from "react";

export interface DashboardDataTableRow {
  cells: readonly ReactNode[];
  id: string;
  selected?: boolean;
}

interface DashboardDataTableProps {
  ariaLabel: string;
  className?: string;
  emptyMessage?: string;
  headers: readonly string[];
  minimumWidth?: number;
  rows: readonly DashboardDataTableRow[];
}

export function DashboardDataTable({
  ariaLabel,
  className = "",
  emptyMessage = "Nenhum registro disponível.",
  headers,
  minimumWidth,
  rows,
}: DashboardDataTableProps) {
  return (
    <div className={`dashboard-data-table-scroll ${className}`.trim()}>
      <table
        aria-label={ariaLabel}
        style={minimumWidth ? { minWidth: `${minimumWidth}px` } : undefined}
      >
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="dashboard-data-table-empty" colSpan={headers.length}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                aria-selected={row.selected || undefined}
                className={row.selected ? "dashboard-data-table-row-selected" : undefined}
                key={row.id}
              >
                {row.cells.map((cell, index) => (
                  <td key={`${row.id}-${headers[index] ?? index}`}>{cell}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
