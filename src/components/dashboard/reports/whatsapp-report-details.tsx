"use client";

import { useState } from "react";

import type {
  WhatsAppReport,
  WhatsAppReportPhoto,
} from "@/data/whatsapp-reports-demo";

import { DashboardIcon } from "../icon";
import { DashboardButton, StatusBadge } from "../ui";

interface WhatsAppReportDetailsProps {
  report?: WhatsAppReport;
}

export function WhatsAppReportDetails({
  report,
}: WhatsAppReportDetailsProps) {
  const [previewPhoto, setPreviewPhoto] = useState<WhatsAppReportPhoto | null>(
    null,
  );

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

  const photoItems: WhatsAppReportPhoto[] =
    report.photoItems && report.photoItems.length > 0
      ? report.photoItems
      : report.photos.map((label) => ({ label }));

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
        <h3 id="report-photos-title">Fotos enviadas ({photoItems.length})</h3>
        {photoItems.length === 0 ? (
          <p className="report-photos-empty">Nenhuma foto anexada neste relato.</p>
        ) : (
          <ul>
            {photoItems.map((photo, index) => (
              <li
                className={photo.url ? "report-photo-item has-image" : "report-photo-item"}
                key={`${photo.label}-${index}`}
              >
                {photo.url ? (
                  <button
                    aria-label={`Ampliar foto: ${photo.label}`}
                    className="report-photo-trigger"
                    onClick={() => setPreviewPhoto(photo)}
                    type="button"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt={`${photo.label} — ${report.loss} (${report.neighborhood})`}
                      loading="lazy"
                      src={photo.url}
                    />
                    <span>{photo.label}</span>
                  </button>
                ) : (
                  <span>{photo.label}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {previewPhoto?.url ? (
        <div
          aria-label={`Visualização ampliada: ${previewPhoto.label}`}
          aria-modal="true"
          className="report-photo-lightbox"
          onClick={() => setPreviewPhoto(null)}
          role="dialog"
        >
          <div
            className="report-photo-lightbox-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="report-photo-lightbox-header">
              <strong>
                {previewPhoto.label} · {report.loss} ({report.neighborhood})
              </strong>
              <button
                aria-label="Fechar visualização da foto"
                className="report-photo-lightbox-close"
                onClick={() => setPreviewPhoto(null)}
                type="button"
              >
                Fechar
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={`${previewPhoto.label} — ${report.loss} (${report.neighborhood})`}
              src={previewPhoto.url}
            />
          </div>
        </div>
      ) : null}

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
