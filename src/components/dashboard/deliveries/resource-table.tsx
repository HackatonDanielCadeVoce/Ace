import type { ReactNode } from "react";

import type { ResourceRow } from "@/data/deliveries-demo";

import { DashboardDataTable } from "../data-table";
import {
  DashboardCard,
  DashboardSectionHeading,
  StatusBadge,
} from "../ui";

interface ResourceTableProps {
  action?: ReactNode;
  headers: readonly string[];
  labelledBy: string;
  rows: readonly ResourceRow[];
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
    <DashboardCard
      className="resource-table-card"
      labelledBy={labelledBy}
    >
      <DashboardSectionHeading
        action={action}
        id={labelledBy}
        title={title}
      />
      <DashboardDataTable
        ariaLabel={title}
        className="resource-table-scroll"
        headers={headers}
        minimumWidth={820}
        rows={rows.map((row) => ({
          id: row.id,
          cells: [
            ...row.cells,
            <StatusBadge key={`${row.id}-status`} variant={row.status.variant}>
              {row.status.label}
            </StatusBadge>,
          ],
        }))}
      />
    </DashboardCard>
  );
}
