import { DashboardDataTable } from "../data-table";
import {
  DashboardCard,
  DashboardSectionHeading,
} from "../ui";

interface ResourceTableProps {
  headers: readonly string[];
  labelledBy: string;
  rows: { id: string; cells: string[] }[];
  title: string;
}

export function ResourceTable({
  headers,
  labelledBy,
  rows,
  title,
}: ResourceTableProps) {
  return (
    <DashboardCard className="resource-table-card" labelledBy={labelledBy}>
      <DashboardSectionHeading id={labelledBy} title={title} />
      <DashboardDataTable
        ariaLabel={title}
        className="resource-table-scroll"
        headers={headers}
        minimumWidth={640}
        rows={rows.map((row) => ({ ...row, cells: row.cells }))}
      />
    </DashboardCard>
  );
}
