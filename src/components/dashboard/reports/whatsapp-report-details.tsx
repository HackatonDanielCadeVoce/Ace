import type { WhatsAppReport } from "@/data/whatsapp-reports-demo";

import { DashboardIcon } from "../icon";
import { DashboardButton, StatusBadge } from "../ui";

interface WhatsAppReportDetailsProps {
  report?: WhatsAppReport;
}

export function WhatsAppReportDetails({
  report,
}: WhatsAppReportDetailsProps) {
  if (!report) {
    return (
      <section
        aria-label="Detalhes do relato"
        className="dashboard-card whatsapp-report-details report-empty-details"
      >
        <p>Selecione um relato para ver seus detalhes.</p>
      </section>
    );
  }

  const categoryLabel =
    report.category === "natural" ? "Desastre natural" : "Desastre individual";
  const priorityVariant = report.priority === "alta" ? "danger" : "info";

  return (
    <section
      aria-labelledby="whatsapp-report-details-title"
      className="dashboard-card whatsapp-report-details"
    >
      <p className="report-details-meta">
        Relato {report.id} · recebido às {report.receivedAt} pelo WhatsApp
      </p>
      <h2 id="whatsapp-report-details-title">
        {report.loss} · {report.neighborhood}
      </h2>
      <div className="report-detail-badges">
        <StatusBadge variant="info">
          {categoryLabel} · {report.event.toLowerCase()}
        </StatusBadge>
        <StatusBadge variant={priorityVariant}>
          Prioridade {report.priority}
        </StatusBadge>
      </div>

      <dl className="report-detail-grid">
        <div>
          <dt>Responsável</dt>
          <dd>{report.person}</dd>
        </div>
        <div>
          <dt>CPF</dt>
          <dd>{report.cpf}</dd>
        </div>
        <div>
          <dt>Contato</dt>
          <dd>{report.phone}</dd>
        </div>
        <div>
          <dt>Localização</dt>
          <dd>{report.address}</dd>
        </div>
        <div>
          <dt>Pessoas na família</dt>
          <dd>{report.familySize}</dd>
        </div>
        <div>
          <dt>Vulnerabilidade</dt>
          <dd>{report.vulnerabilityDetails}</dd>
        </div>
      </dl>

      <div className="report-cadunico">
        <DashboardIcon name="check" size={22} />
        <div>
          <strong>
            {report.cadUnico.startsWith("Cadastro") ? "Encontrada no CadÚnico" : report.cadUnico}
          </strong>
          <p>{report.cadUnico}</p>
        </div>
      </div>

      <section aria-labelledby="report-photos-title" className="report-photos">
        <h3 id="report-photos-title">Fotos enviadas ({report.photos.length})</h3>
        <ul>
          {report.photos.map((photo) => (
            <li key={photo}>{photo}</li>
          ))}
        </ul>
      </section>

      <div className="report-detail-actions">
        <DashboardButton
          className="report-detail-link"
          disabled
          title="A consulta completa depende da integração e do controle de acesso."
          variant="subtle"
        >
          <DashboardIcon name="eye" size={18} />
          Ver dados completos (acesso registrado)
        </DashboardButton>
        <DashboardButton
          disabled
          title="A integração com entregas de materiais ainda não está disponível."
        >
          <DashboardIcon name="truck" size={18} />
          Incluir na entrega de materiais
        </DashboardButton>
        <DashboardButton
          disabled
          title="A integração com protocolos individuais ainda não está disponível."
          variant="secondary"
        >
          Abrir protocolo individual
        </DashboardButton>
      </div>
    </section>
  );
}
