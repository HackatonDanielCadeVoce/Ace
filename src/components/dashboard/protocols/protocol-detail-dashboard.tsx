import Link from "next/link";

import type { ProtocolDetail } from "@/lib/protocol-contracts";

import { DashboardHeader } from "../dashboard-header";
import { DashboardIcon } from "../icon";
import {
  DashboardCard,
  DashboardLink,
  DashboardSectionHeading,
  StatusBadge,
} from "../ui";
import { ProtocolOperationsPanel } from "./protocol-operations-panel";

interface ProtocolDetailDashboardProps {
  canInspect: boolean;
  canIssue: boolean;
  canManage: boolean;
  protocol: ProtocolDetail;
  simulation: boolean;
}

export function ProtocolDetailDashboard({
  canInspect,
  canIssue,
  canManage,
  protocol,
  simulation,
}: ProtocolDetailDashboardProps) {
  const fields = [
    { label: "Tipo", value: protocol.type },
    {
      label: "Descrição da solicitação",
      value: "Texto livre não exibido nesta integração.",
    },
    { label: "Bairro", value: protocol.neighborhood },
    {
      label: "Endereço completo",
      value: "Restrito nesta tela; exibimos somente o bairro.",
    },
    { label: "Origem", value: protocol.origin },
    { label: "Recebido em", value: protocol.openedAt },
    { label: "Prazo", value: protocol.deadline ?? "Sem prazo futuro registrado" },
    {
      label: "Dados do solicitante",
      value: "Dados pessoais e de contato não são exibidos nesta integração.",
    },
  ];

  return (
    <div className="protocol-detail-page">
      <nav aria-label="Navegação estrutural" className="protocol-detail-breadcrumb">
        <ol>
          <li>
            <Link href="/protocolos-laudos">Protocolos e laudos</Link>
          </li>
          <li aria-current="page">{protocol.id}</li>
        </ol>
      </nav>
      <DashboardHeader
        action={
          <div className="protocol-detail-actions">
            <StatusBadge variant={protocol.statusVariant}>
              {protocol.status}
            </StatusBadge>
            {canManage && (
              <DashboardLink href="#protocol-workflow-title" variant="secondary">
                Workflow
              </DashboardLink>
            )}
            {canInspect && (
              <DashboardLink href="#protocol-inspections-title">
                Vistorias e arquivos
              </DashboardLink>
            )}
            {canIssue && (
              <DashboardLink href="#protocol-reports-title" variant="secondary">
                Emitir laudo
              </DashboardLink>
            )}
          </div>
        }
        description={`Protocolo ${protocol.id} · aberto em ${protocol.openedAt}`}
        title={`${protocol.type} · ${protocol.id}`}
      />
      <ProtocolOperationsPanel
        canInspect={canInspect}
        canIssue={canIssue}
        canManage={canManage}
        protocolNumber={protocol.id}
        simulation={simulation}
      />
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
            {fields.map((field) => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="protocol-documents-title" className="protocol-photos">
            <h3 id="protocol-documents-title">Documentos e anexos</h3>
            <p>
              Arquivos privados não são disponibilizados nesta integração.
            </p>
          </section>
        </DashboardCard>
        <div className="protocol-detail-sidebar">
          <DashboardCard
            className="protocol-timeline-card"
            labelledBy="protocol-timeline-title"
          >
            <DashboardSectionHeading
              id="protocol-timeline-title"
              title="Andamento auditável"
            />
            {protocol.timeline.length === 0 ? (
              <p className="protocol-empty-message">
                Não há eventos com autoria disponíveis para exibição.
              </p>
            ) : (
              <ol className="protocol-timeline">
                {protocol.timeline.map((step, index) => (
                  <li
                    className="protocol-timeline-step protocol-timeline-step-completed"
                    key={step.id}
                  >
                    <span className="protocol-timeline-indicator">
                      <span className="protocol-timeline-marker">
                        <DashboardIcon name="check" size={16} />
                      </span>
                      {index < protocol.timeline.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="protocol-timeline-connector"
                        />
                      )}
                    </span>
                    <span className="protocol-timeline-copy">
                      <strong>{step.title}</strong>
                      <span>{step.detail}</span>
                      <span>{step.author}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </DashboardCard>
          <DashboardCard
            className="protocol-agencies-card"
            labelledBy="protocol-agencies-title"
          >
            <DashboardSectionHeading
              id="protocol-agencies-title"
              title="Órgãos envolvidos"
            />
            {protocol.agencies.length === 0 ? (
              <p className="protocol-empty-message">
                Nenhum encaminhamento registrado.
              </p>
            ) : (
              <ul className="protocol-agencies">
                {protocol.agencies.map((agency) => (
                  <li key={agency.id}>
                    <span>
                      <strong>{agency.name}</strong>
                      <span>Encaminhamento registrado</span>
                    </span>
                    <StatusBadge
                      variant={
                        agency.status === "Concluído"
                          ? "success"
                          : agency.status === "Aguarda retorno"
                            ? "attention"
                            : "neutral"
                      }
                    >
                      {agency.status === "Concluído" && (
                        <DashboardIcon name="check" size={14} />
                      )}
                      {agency.status}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            )}
            {canManage && (
              <DashboardLink href="#protocol-workflow-title" variant="secondary">
                Encaminhar a outro órgão
              </DashboardLink>
            )}
          </DashboardCard>
        </div>
      </div>
    </div>
  );
}
