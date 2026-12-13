import {
  type ReportFilter,
  type WhatsAppReport,
} from "@/data/whatsapp-reports-demo";

import { DashboardIcon } from "../icon";
import { StatusBadge } from "../ui";

interface WhatsAppReportTableProps {
  activeFilter: ReportFilter;
  onSelect: (reportId: string) => void;
  reports: readonly WhatsAppReport[];
  selectedId?: string;
  simulated?: boolean;
}

const headings: Record<ReportFilter, string> = {
  all: "Todos os relatos",
  natural: "Relatos de desastre natural",
  individual: "Relatos de desastre individual",
  untriaged: "Relatos sem triagem",
  vulnerable: "Relatos de famílias vulneráveis",
};

const statusVariants = {
  "Sem triagem": "attention",
  "Na entrega": "success",
  Triado: "info",
} as const;

export function WhatsAppReportTable({
  activeFilter,
  onSelect,
  reports,
  selectedId,
  simulated = true,
}: WhatsAppReportTableProps) {
  return (
    <section
      aria-labelledby="whatsapp-report-list-title"
      className="dashboard-card whatsapp-report-list"
    >
      <div className="dashboard-card-heading">
        <h2 id="whatsapp-report-list-title">{headings[activeFilter]}</h2>
        <span className="report-sample-count">
          {simulated ? `${reports.length} exemplos` : `${reports.length} registros`}
        </span>
      </div>
      {reports.length === 0 ? (
        <p className="report-empty-state">
          {simulated
            ? "Não há exemplos demonstrativos nesta categoria."
            : "Nenhum relato registrado nesta categoria."}
        </p>
      ) : (
        <div className="whatsapp-report-table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Recebido</th>
                <th scope="col">Responsável</th>
                <th scope="col">Perda</th>
                <th scope="col">Vulnerabilidade</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr
                  aria-selected={report.id === selectedId}
                  className={report.id === selectedId ? "report-row-selected" : ""}
                  key={report.id}
                  onClick={() => onSelect(report.id)}
                >
                  <td>
                    <button
                      aria-label={`Abrir relato ${report.id}, recebido às ${report.receivedAt}`}
                      className="report-row-open"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(report.id);
                      }}
                      type="button"
                    >
                      {report.receivedAt}
                    </button>
                  </td>
                  <td>
                    <strong>{report.person}</strong>
                    <span className="report-row-subtitle">{report.neighborhood}</span>
                  </td>
                  <td>
                    <span className="report-loss">
                      <DashboardIcon
                        name={report.event === "Alagamento" ? "cloud-rain" : "wind"}
                        size={20}
                      />
                      {report.loss}
                    </span>
                  </td>
                  <td>
                    {report.vulnerabilities.length > 0 ? (
                      <span className="report-vulnerabilities">
                        {report.vulnerabilities.map((vulnerability) => (
                          <span className="report-vulnerability" key={vulnerability}>
                            {vulnerability}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="muted-text">Nenhuma</span>
                    )}
                  </td>
                  <td>
                    <StatusBadge variant={statusVariants[report.status]}>
                      {report.status}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
