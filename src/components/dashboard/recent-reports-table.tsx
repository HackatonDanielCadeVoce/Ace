import Link from "next/link";
import type { DashboardReportItem } from "@/lib/dashboard-summary";

import { DashboardIcon } from "./icon";
import {
  DashboardCard,
  DashboardSectionHeading,
  StatusBadge,
} from "./ui";

interface RecentReportsTableProps {
  reports: readonly DashboardReportItem[];
}

export function RecentReportsTable({ reports }: RecentReportsTableProps) {
  return (
    <DashboardCard
      labelledBy="recent-reports-title"
      className="recent-reports"
      id="relatos-recentes"
    >
      <DashboardSectionHeading
        action={
          <Link className="dashboard-disabled-link" href="/relatos-whatsapp">
            Abrir relatos
          </Link>
        }
        id="recent-reports-title"
        title="Relatos recentes do WhatsApp"
      />

      {reports.length === 0 ? (
        <p className="muted-text">Nenhum relato registrado até o momento.</p>
      ) : (
        <div className="reports-table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Recebido</th>
                <th scope="col">Tipo</th>
                <th scope="col">Bairro</th>
                <th scope="col">Pessoas</th>
                <th scope="col">Vulnerabilidade</th>
                <th scope="col">CadÚnico</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.id}>
                  <td>{report.time}</td>
                  <td>
                    <div className="report-type">
                      <DashboardIcon name={report.icon} size={20} />
                      <span>
                        <strong>{report.type}</strong>
                        <span>{report.description}</span>
                      </span>
                    </div>
                  </td>
                  <td>{report.neighborhood}</td>
                  <td>{report.people}</td>
                  <td>
                    {report.vulnerabilities.length > 0 ? (
                      <div className="report-tags">
                        {report.vulnerabilities.map((vulnerability) => (
                          <StatusBadge key={vulnerability} variant="warning">
                            {vulnerability}
                          </StatusBadge>
                        ))}
                      </div>
                    ) : (
                      <span className="muted-text">Nenhuma</span>
                    )}
                  </td>
                  <td>
                    {report.cadUnico === "Inscrita" ? (
                      <StatusBadge variant="success">
                        <DashboardIcon name="check" size={15} />
                        {report.cadUnico}
                      </StatusBadge>
                    ) : (
                      <span className="muted-text">{report.cadUnico}</span>
                    )}
                  </td>
                  <td>
                    <StatusBadge variant={report.statusTone}>
                      {report.status}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
