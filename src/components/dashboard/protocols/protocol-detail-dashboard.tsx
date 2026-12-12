import Link from "next/link";

import { demoProtocolDetail } from "@/data/protocol-detail-demo";

import { DashboardHeader } from "../dashboard-header";
import { DashboardIcon } from "../icon";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
  StatusBadge,
} from "../ui";

export function ProtocolDetailDashboard() {
  return (
    <div className="protocol-detail-page">
      <nav aria-label="Navegação estrutural" className="protocol-detail-breadcrumb">
        <ol>
          <li>
            <Link href="/protocolos-laudos">Protocolos e laudos</Link>
          </li>
          <li aria-current="page">{demoProtocolDetail.id}</li>
        </ol>
      </nav>
      <DashboardHeader
        action={
          <div className="protocol-detail-actions">
            <div className="protocol-detail-action-group">
              <DashboardButton
                aria-describedby="protocol-inspection-help"
                disabled
                title="Registrar vistoria será habilitado após a integração."
              >
                <DashboardIcon name="check" size={18} />
                Registrar vistoria
              </DashboardButton>
              <span id="protocol-inspection-help">
                Disponível após a integração
              </span>
            </div>
            <div className="protocol-detail-action-group">
              <DashboardButton
                aria-describedby="protocol-report-help"
                disabled
                title="O laudo só poderá ser emitido após uma vistoria integrada."
                variant="secondary"
              >
                Emitir laudo
              </DashboardButton>
              <span id="protocol-report-help">
                Disponível após a vistoria e integração
              </span>
            </div>
          </div>
        }
        description={`${demoProtocolDetail.summary} · prazo da vistoria: ${demoProtocolDetail.deadline}`}
        title={`${demoProtocolDetail.title} · ${demoProtocolDetail.id}`}
      />
      <p className="protocol-detail-demo-notice">
        Demonstração visual: dados pessoais, fotos e andamento são fictícios e
        não representam solicitações reais.
      </p>
      <div className="protocol-detail-layout">
        <DashboardCard
          className="protocol-request-card"
          labelledBy="protocol-request-title"
        >
          <DashboardSectionHeading
            id="protocol-request-title"
            title="Solicitação"
          />
          <dl className="protocol-detail-fields">
            {demoProtocolDetail.requester.map((field) => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
          <div
            aria-label="Fotos enviadas (2)"
            className="protocol-photos"
            role="group"
          >
            <h3>Fotos enviadas (2)</h3>
            <ul>
              {demoProtocolDetail.photos.map((photo) => (
                <li key={photo}>
                  <div aria-label={`Imagem demonstrativa: ${photo}`} role="img">
                    {photo}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </DashboardCard>
        <div className="protocol-detail-sidebar">
          <DashboardCard
            className="protocol-timeline-card"
            labelledBy="protocol-timeline-title"
          >
            <DashboardSectionHeading
              id="protocol-timeline-title"
              title="Andamento"
            />
            <ol className="protocol-timeline">
              {demoProtocolDetail.timeline.map((step, index) => (
                <li
                  aria-current={step.state === "current" ? "step" : undefined}
                  className={`protocol-timeline-step protocol-timeline-step-${step.state}`}
                  key={step.title}
                >
                  <span className="protocol-timeline-indicator">
                    <span className="protocol-timeline-marker">
                      {step.state === "completed" && (
                        <DashboardIcon name="check" size={16} />
                      )}
                    </span>
                    {index < demoProtocolDetail.timeline.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="protocol-timeline-connector"
                      />
                    )}
                  </span>
                  <span className="protocol-timeline-copy">
                    <strong>
                      {step.state === "completed" && (
                        <span className="sr-only">Concluído: </span>
                      )}
                      {step.state === "current" && (
                        <span className="sr-only">Etapa atual: </span>
                      )}
                      {step.title}
                    </strong>
                    <span>{step.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          </DashboardCard>
          <DashboardCard
            className="protocol-agencies-card"
            labelledBy="protocol-agencies-title"
          >
            <DashboardSectionHeading
              id="protocol-agencies-title"
              title="Órgãos envolvidos"
            />
            <ul className="protocol-agencies">
              {demoProtocolDetail.agencies.map((agency) => (
                <li key={agency.name}>
                  <span>
                    <strong>{agency.name}</strong>
                    <span>{agency.responsibility}</span>
                  </span>
                  <StatusBadge variant={agency.variant}>
                    {agency.status === "Concluído" && (
                      <DashboardIcon name="check" size={14} />
                    )}
                    {agency.status}
                  </StatusBadge>
                </li>
              ))}
            </ul>
            <div className="protocol-detail-action-group protocol-forward-action-group">
              <DashboardButton
                aria-describedby="protocol-forward-help"
                className="protocol-forward-button"
                disabled
                title="O encaminhamento depende da integração com os órgãos."
                variant="secondary"
              >
                Encaminhar a outro órgão
              </DashboardButton>
              <span id="protocol-forward-help">
                Disponível após a integração com os órgãos
              </span>
            </div>
          </DashboardCard>
        </div>
      </div>
    </div>
  );
}
