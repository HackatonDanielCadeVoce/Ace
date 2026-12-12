import type { ReactNode } from "react";

import type { ResourceRow } from "@/data/deliveries-demo";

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
      <div className="resource-table-scroll">
        <table>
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
            {rows.map((row) => (
              <tr key={row.id}>
                {row.cells.map((cell, index) => (
                  <td key={`${row.id}-${headers[index]}`}>{cell}</td>
                ))}
                <td>
                  <StatusBadge variant={row.status.variant}>
                    {row.status.label}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardCard>
  );
}
