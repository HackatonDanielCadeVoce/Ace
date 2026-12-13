"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useId, useRef, useState } from "react";

import type {
  WhatsAppReport,
  WhatsAppReportPhoto,
} from "@/data/whatsapp-reports-demo";
import type {
  DadosCompletosRelatoDto,
  MaterialAtivoRelatoDto,
  ResultadoAberturaProtocoloRelatoDto,
  ResultadoInclusaoEntregaRelatoDto,
} from "@/lib/whatsapp-ingestion";

import { DashboardIcon } from "../icon";
import { DashboardButton, FormField, StatusBadge } from "../ui";

export interface WhatsAppActionCapabilities {
  canViewFullData: boolean;
  canCreateDelivery: boolean;
  canOpenProtocol: boolean;
}

interface WhatsAppReportDetailsProps {
  report?: WhatsAppReport;
  simulated?: boolean;
  capabilities?: WhatsAppActionCapabilities;
  materials?: MaterialAtivoRelatoDto[];
  onReportUpdated?: (reportId: string, patch: Partial<WhatsAppReport>) => void;
}

function defaultTomorrowLocalInput(): string {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export function WhatsAppReportDetails({
  report,
  simulated = true,
  capabilities = {
    canViewFullData: false,
    canCreateDelivery: false,
    canOpenProtocol: false,
  },
  materials = [],
  onReportUpdated,
}: WhatsAppReportDetailsProps) {
  const router = useRouter();
  const [previewPhoto, setPreviewPhoto] = useState<WhatsAppReportPhoto | null>(
    null,
  );
  const auditDialogRef = useRef<HTMLDialogElement>(null);
  const deliveryDialogRef = useRef<HTMLDialogElement>(null);
  const protocolDialogRef = useRef<HTMLDialogElement>(null);

  const auditTitleId = useId();
  const auditReasonId = useId();
  const deliveryTitleId = useId();
  const deliveryMaterialId = useId();
  const deliveryQtyId = useId();
  const deliveryDateId = useId();
  const deliveryReasonId = useId();
  const protocolTitleId = useId();
  const protocolPurposeId = useId();

  const [auditReason, setAuditReason] = useState(
    "Conferência cadastral para triagem de atendimento da Defesa Civil",
  );
  const [auditResult, setAuditResult] = useState<DadosCompletosRelatoDto | null>(
    null,
  );
  const [deliveryMaterial, setDeliveryMaterial] = useState(
    materials[0]?.id ?? "",
  );
  const [deliveryQty, setDeliveryQty] = useState("1");
  const [deliveryPlannedAt, setDeliveryPlannedAt] = useState(
    defaultTomorrowLocalInput,
  );
  const [deliveryReason, setDeliveryReason] = useState(
    "Entrega emergencial solicitada pelo painel de relatos W04",
  );
  const [deliveryResult, setDeliveryResult] =
    useState<ResultadoInclusaoEntregaRelatoDto | null>(null);
  const [protocolPurpose, setProtocolPurpose] = useState(
    "Atendimento individual e vistoria técnica originados em relato W04",
  );
  const [protocolRequestLaudo, setProtocolRequestLaudo] = useState(false);
  const [protocolResult, setProtocolResult] =
    useState<ResultadoAberturaProtocoloRelatoDto | null>(null);

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  useEffect(() => {
    setPreviewPhoto(null);
    setAuditResult(null);
    setDeliveryResult(null);
    setProtocolResult(null);
    setActionError("");
    setActionNotice("");
  }, [report?.id]);

  useEffect(() => {
    if (!deliveryMaterial && materials.length > 0) {
      setDeliveryMaterial(materials[0].id);
    }
  }, [deliveryMaterial, materials]);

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

  const occurrenceId = report.occurrenceId;
  const actionsEnabled = !simulated && Boolean(occurrenceId);
  const activeProtocolNumber =
    protocolResult?.protocolNumber ??
    deliveryResult?.protocolNumber ??
    report.protocolNumber ??
    null;

  const categoryLabel =
    report.category === "natural" ? "Desastre natural" : "Desastre individual";
  const priorityVariant = report.priority === "alta" ? "danger" : "info";

  async function handleAuditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!occurrenceId || !report) return;
    setBusy(true);
    setActionError("");
    setActionNotice("");
    try {
      const response = await fetch(
        `/api/interno/relatos-whatsapp/${encodeURIComponent(occurrenceId)}/acesso-dados`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ motivo: auditReason.trim() }),
        },
      );
      const data = (await response.json()) as DadosCompletosRelatoDto & {
        error?: string;
      };
      if (!response.ok) {
        setActionError(data.error ?? "Não foi possível consultar os dados.");
        return;
      }
      setAuditResult(data);
      setActionNotice(
        `Acesso auditado em dc.auditoria (${data.auditId.slice(0, 8)}).`,
      );
      auditDialogRef.current?.close();
    } catch {
      setActionError("Falha de rede ao consultar os dados completos.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeliverySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!occurrenceId || !report) return;
    setBusy(true);
    setActionError("");
    setActionNotice("");
    try {
      const plannedIso = new Date(deliveryPlannedAt).toISOString();
      const response = await fetch(
        `/api/interno/relatos-whatsapp/${encodeURIComponent(occurrenceId)}/entrega`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plannedAt: plannedIso,
            reason: deliveryReason.trim(),
            items: [
              {
                materialId: deliveryMaterial,
                planned: deliveryQty.trim(),
              },
            ],
          }),
        },
      );
      const data = (await response.json()) as ResultadoInclusaoEntregaRelatoDto & {
        error?: string;
      };
      if (!response.ok) {
        setActionError(data.error ?? "Não foi possível programar a entrega.");
        return;
      }
      setDeliveryResult(data);
      setActionNotice(
        `Entrega programada com sucesso no protocolo ${data.protocolNumber}.`,
      );
      onReportUpdated?.(report.id, {
        status: "Na entrega",
        protocolNumber: data.protocolNumber,
        familyOccurrenceId: data.familyOccurrenceId,
      });
      deliveryDialogRef.current?.close();
      router.refresh();
    } catch {
      setActionError("Falha de rede ao incluir relato na entrega.");
    } finally {
      setBusy(false);
    }
  }

  async function handleProtocolSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!occurrenceId || !report) return;
    setBusy(true);
    setActionError("");
    setActionNotice("");
    try {
      const response = await fetch(
        `/api/interno/relatos-whatsapp/${encodeURIComponent(occurrenceId)}/protocolo`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            finalidade: protocolPurpose.trim(),
            solicitarLaudo: protocolRequestLaudo,
          }),
        },
      );
      const data = (await response.json()) as ResultadoAberturaProtocoloRelatoDto & {
        error?: string;
      };
      if (!response.ok) {
        setActionError(data.error ?? "Não foi possível abrir o protocolo.");
        return;
      }
      setProtocolResult(data);
      setActionNotice(
        data.alreadyExists
          ? `Esta ocorrência já está vinculada ao protocolo ${data.protocolNumber}.`
          : `Protocolo individual ${data.protocolNumber} aberto com sucesso.`,
      );
      onReportUpdated?.(report.id, {
        category: "individual",
        status: report.status === "Na entrega" ? "Na entrega" : "Triado",
        protocolNumber: data.protocolNumber,
      });
      protocolDialogRef.current?.close();
      router.refresh();
    } catch {
      setActionError("Falha de rede ao abrir o protocolo individual.");
    } finally {
      setBusy(false);
    }
  }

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
        {activeProtocolNumber && (
          <StatusBadge variant="success">{activeProtocolNumber}</StatusBadge>
        )}
      </div>

      <dl className="report-detail-grid">
        <div>
          <dt>Responsável</dt>
          <dd>{report.person}</dd>
        </div>
        <div>
          <dt>CPF</dt>
          <dd>{auditResult ? auditResult.cpf : report.cpf}</dd>
        </div>
        <div>
          <dt>Contato</dt>
          <dd>{auditResult ? auditResult.phone : report.phone}</dd>
        </div>
        <div>
          <dt>Localização</dt>
          <dd>{auditResult ? auditResult.address : report.address}</dd>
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

      {report.description && (
        <div className="report-description-box">
          <strong>Relato registrado</strong>
          <p>{report.description}</p>
        </div>
      )}

      <div className="report-cadunico">
        <DashboardIcon name="check" size={22} />
        <div>
          <strong>
            {report.cadUnico.startsWith("Cadastro")
              ? "Encontrada no CadÚnico"
              : report.cadUnico}
          </strong>
          <p>{report.cadUnico}</p>
        </div>
      </div>

      {auditResult && (
        <div className="report-audit-box" role="status">
          <strong>
            Acesso registrado em auditoria ({auditResult.auditId})
          </strong>
          <p>
            Horário:{" "}
            {new Date(auditResult.recordedAt).toLocaleString("pt-BR")}
          </p>
          {(auditResult.cpfRestricted || auditResult.phoneRestricted) && (
            <p className="muted-text">
              {[auditResult.cpfRestriction, auditResult.phoneRestriction]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      )}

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
      {actionError && (
        <p className="stock-error" role="alert">
          {actionError}
        </p>
      )}
      {actionNotice && (
        <p className="stock-success" role="status">
          {actionNotice}
        </p>
      )}

      <div className="report-detail-actions">
        <DashboardButton
          className="report-detail-link"
          disabled={!actionsEnabled || !capabilities.canViewFullData || busy}
          onClick={() => {
            setActionError("");
            auditDialogRef.current?.showModal();
          }}
          title={
            !actionsEnabled
              ? "Disponível apenas para relatos reais gravados no banco."
              : capabilities.canViewFullData
                ? "Registrar motivo em auditoria para consultar os dados detalhados."
                : "Exige permissão de atendimento, protocolo ou leitura de dados pessoais."
          }
          variant="subtle"
        >
          <DashboardIcon name="eye" size={18} />
          Ver dados completos (acesso registrado)
        </DashboardButton>

        <DashboardButton
          disabled={
            !actionsEnabled ||
            !capabilities.canCreateDelivery ||
            materials.length === 0 ||
            busy
          }
          onClick={() => {
            setActionError("");
            deliveryDialogRef.current?.showModal();
          }}
          title={
            !actionsEnabled
              ? "Disponível apenas para relatos reais gravados no banco."
              : !capabilities.canCreateDelivery
                ? "A permissão entrega.gerenciar é necessária."
                : materials.length === 0
                  ? "Cadastre ao menos um material em /estoque antes de programar entregas."
                  : "Programar entrega de materiais para esta ocorrência."
          }
        >
          <DashboardIcon name="truck" size={18} />
          Incluir na entrega de materiais
        </DashboardButton>

        {activeProtocolNumber ? (
          <Link
            className="dashboard-button dashboard-button-secondary"
            href={`/protocolos-laudos/${encodeURIComponent(activeProtocolNumber)}`}
          >
            Abrir protocolo {activeProtocolNumber}
          </Link>
        ) : (
          <DashboardButton
            disabled={!actionsEnabled || !capabilities.canOpenProtocol || busy}
            onClick={() => {
              setActionError("");
              protocolDialogRef.current?.showModal();
            }}
            title={
              !actionsEnabled
                ? "Disponível apenas para relatos reais gravados no banco."
                : capabilities.canOpenProtocol
                  ? "Converter ocorrência em protocolo individual acompanhado por órgãos."
                  : "A permissão protocolo.gerenciar é necessária."
            }
            variant="secondary"
          >
            Abrir protocolo individual
          </DashboardButton>
        )}

        {deliveryResult && (
          <Link
            className="dashboard-button dashboard-button-subtle"
            href="/entregas-recursos"
          >
            Ver entregas programadas
          </Link>
        )}
      </div>

      {/* Diálogo LGPD: Ver dados completos com registro em dc.auditoria */}
      <dialog
        aria-labelledby={auditTitleId}
        className="nexus-modal"
        ref={auditDialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={auditTitleId}>Registrar acesso a dados completos (LGPD)</h1>
          <button
            aria-label="Fechar janela"
            className="nexus-modal-close"
            onClick={() => auditDialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          A consulta grava usuário, data e justificativa na tabela imutável{" "}
          <code>dc.auditoria</code>. Campos restritos (CPF/telefone) são liberados apenas conforme as permissões da sua conta.
        </p>
        <form className="nexus-modal-form" onSubmit={handleAuditSubmit}>
          <FormField id={auditReasonId} label="Justificativa operacional">
            <textarea
              autoFocus
              className="form-control"
              id={auditReasonId}
              maxLength={300}
              minLength={5}
              name="motivo"
              onChange={(e) => setAuditReason(e.currentTarget.value)}
              required
              rows={3}
              value={auditReason}
            />
          </FormField>
          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => auditDialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Registrando..." : "Confirmar acesso auditado"}
            </DashboardButton>
          </div>
        </form>
      </dialog>

      {/* Diálogo: Incluir em entrega de materiais */}
      <dialog
        aria-labelledby={deliveryTitleId}
        className="nexus-modal"
        ref={deliveryDialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={deliveryTitleId}>Incluir relato em entrega de materiais</h1>
          <button
            aria-label="Fechar janela"
            className="nexus-modal-close"
            onClick={() => deliveryDialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          Programa uma entrega em <code>dc.entrega</code> com protocolo e vínculo familiar para {report.person}.
        </p>
        <form className="nexus-modal-form" onSubmit={handleDeliverySubmit}>
          <FormField id={deliveryMaterialId} label="Material">
            <select
              autoFocus
              className="form-control"
              id={deliveryMaterialId}
              name="materialId"
              onChange={(e) => setDeliveryMaterial(e.currentTarget.value)}
              required
              value={deliveryMaterial}
            >
              {materials.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.unit})
                </option>
              ))}
            </select>
          </FormField>
          <FormField id={deliveryQtyId} label="Quantidade planejada">
            <input
              className="form-control"
              id={deliveryQtyId}
              inputMode="numeric"
              min="1"
              name="planned"
              onChange={(e) => setDeliveryQty(e.currentTarget.value)}
              required
              type="number"
              value={deliveryQty}
            />
          </FormField>
          <FormField id={deliveryDateId} label="Previsão da entrega">
            <input
              className="form-control"
              id={deliveryDateId}
              name="plannedAt"
              onChange={(e) => setDeliveryPlannedAt(e.currentTarget.value)}
              required
              type="datetime-local"
              value={deliveryPlannedAt}
            />
          </FormField>
          <FormField id={deliveryReasonId} label="Observação operacional">
            <input
              className="form-control"
              id={deliveryReasonId}
              maxLength={300}
              minLength={3}
              name="reason"
              onChange={(e) => setDeliveryReason(e.currentTarget.value)}
              required
              type="text"
              value={deliveryReason}
            />
          </FormField>
          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => deliveryDialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Programando..." : "Programar entrega"}
            </DashboardButton>
          </div>
        </form>
      </dialog>

      {/* Diálogo: Abrir protocolo individual */}
      <dialog
        aria-labelledby={protocolTitleId}
        className="nexus-modal"
        ref={protocolDialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={protocolTitleId}>Abrir protocolo individual</h1>
          <button
            aria-label="Fechar janela"
            className="nexus-modal-close"
            onClick={() => protocolDialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          Gera um número sequencial <code>PRT-AAAA-NNNN</code> para encaminhamento entre órgãos em W07/W08.
        </p>
        <form className="nexus-modal-form" onSubmit={handleProtocolSubmit}>
          <FormField id={protocolPurposeId} label="Finalidade do protocolo">
            <input
              autoFocus
              className="form-control"
              id={protocolPurposeId}
              maxLength={240}
              minLength={5}
              name="finalidade"
              onChange={(e) => setProtocolPurpose(e.currentTarget.value)}
              required
              type="text"
              value={protocolPurpose}
            />
          </FormField>
          <label className="stock-checkbox">
            <input
              checked={protocolRequestLaudo}
              name="solicitarLaudo"
              onChange={(e) =>
                setProtocolRequestLaudo(e.currentTarget.checked)
              }
              type="checkbox"
            />
            <span>Incluir solicitação de laudo habitacional (W08)</span>
          </label>
          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => protocolDialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Abrindo..." : "Confirmar abertura"}
            </DashboardButton>
          </div>
        </form>
      </dialog>
    </section>
  );
}
