import type { ReactNode } from "react";

import { DashboardDataTable } from "../data-table";
import {
  DashboardCard,
  DashboardSectionHeading,
} from "../ui";

interface ResourceTableProps {
  action?: ReactNode;
  headers: readonly string[];
  labelledBy: string;
  rows: { id: string; cells: ReactNode[] }[];
  title: string;
}

export function ResourceTable({
  action,
  headers,
  labelledBy,
  rows,
  title,
}: ResourceTableProps) {
  return (
    <DashboardCard className="resource-table-card" labelledBy={labelledBy}>
      <DashboardSectionHeading action={action} id={labelledBy} title={title} />
      {rows.length === 0 ? (
        <p className="report-empty-state">Nenhum registro cadastrado até o momento.</p>
      ) : (
        <DashboardDataTable
          ariaLabel={title}
          className="resource-table-scroll"
          headers={headers}
          minimumWidth={640}
          rows={rows}
        />
      )}
    </DashboardCard>
  );
}
