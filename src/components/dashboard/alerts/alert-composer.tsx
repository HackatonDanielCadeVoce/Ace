"use client";

import { useEffect, useMemo, useState } from "react";

import type { AlertSeverity } from "@/data/alert-demo";

import { AlertAreaSelector } from "./alert-area-selector";
import { AlertChannelSelector } from "./alert-channel-selector";
import { AlertPreview } from "./alert-preview";
import { AlertSeverityPicker } from "./alert-severity-picker";
import { AlertStepper } from "./alert-stepper";
import { DashboardIcon } from "../icon";
import { FormField, DashboardButton, StatusBadge } from "../ui";

interface AlertArea {
  id: string;
  name: string;
  category: string;
  source_id: string;
  source: string;
  validFrom: string;
  validUntil: string | null;
}

interface AlertEvent {
  id: string;
  name: string;
  status: string;
}

interface AlertSource {
  id: string;
  name: string;
}

type DbAlertSeverity = "informativo" | "atencao" | "alerta" | "emergencia";

function toApiSeverity(severity: AlertSeverity): DbAlertSeverity {
  if (severity === "severo") return "alerta";
  if (severity === "extremo") return "emergencia";
  return severity;
}

function fromApiSeverity(severity: string): AlertSeverity {
  if (severity === "alerta" || severity === "severo") return "severo";
  if (severity === "emergencia" || severity === "extremo") return "extremo";
  if (severity === "atencao") return "atencao";
  return "informativo";
}

interface AlertRecord {
  id: string;
  title: string;
  message: string;
  severity: DbAlertSeverity | AlertSeverity;
  status: string;
  source_id: string;
  validFrom: string;
  validUntil: string;
  updatedAt: string;
  substitute_id: string | null;
  area_ids: string[];
  event_id: string | null;
}

interface AlertData {
  simulated: boolean;
  sources: AlertSource[];
  areas: AlertArea[];
  events: AlertEvent[];
  alerts: AlertRecord[];
}

interface AlertDraftState {
  severity: AlertSeverity;
  eventId: string;
  sourceId: string;
  title: string;
  areas: string[];
  instructions: string;
  validFrom: string;
  validUntil: string;
  substituteId: string;
  channels: {
    whatsapp: boolean;
    website: boolean;
  };
}

interface AlertMutationResponse {
  id: string;
  updatedAt: string;
  error?: string;
}

function dateTimeLocal(value: Date): string {
  const offset = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 16);
}

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateTimeLocal(date);
}

function initialDraft(): AlertDraftState {
  const now = new Date();
  const until = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  return {
    severity: "severo",
    eventId: "",
    sourceId: "",
    title: "",
    areas: [],
    instructions: "",
    validFrom: dateTimeLocal(now),
    validUntil: dateTimeLocal(until),
    substituteId: "",
    channels: { whatsapp: true, website: true },
  };
}

async function jsonRequest(
  body: Record<string, unknown>,
): Promise<AlertMutationResponse> {
  const response = await fetch("/api/interno/alertas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json()) as AlertMutationResponse;
  if (!response.ok) {
    throw new Error(result.error ?? "Não foi possível concluir a operação.");
  }
  return result;
}

export function AlertComposer() {
  const [draft, setDraft] = useState<AlertDraftState>(initialDraft);
  const [data, setData] = useState<AlertData>({
    simulated: false,
    sources: [],
    areas: [],
    events: [],
    alerts: [],
  });
  const [draftId, setDraftId] = useState("");
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {
    const response = await fetch("/api/interno/alertas", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error ?? "Falha ao carregar alertas.");
    }
    setData(result as AlertData);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/interno/alertas", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "Falha ao carregar alertas.");
        }
        if (active) setData(result as AlertData);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Falha ao carregar alertas.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function updateDraft<Key extends keyof AlertDraftState>(
    key: Key,
    value: AlertDraftState[Key],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function resetDraft() {
    setDraft(initialDraft());
    setDraftId("");
    setExpectedUpdatedAt("");
    setReason("");
  }

  function loadDraft(alert: AlertRecord) {
    setDraft({
      severity: fromApiSeverity(alert.severity),
      eventId: alert.event_id ?? "",
      sourceId: alert.source_id,
      title: alert.title,
      areas: alert.area_ids,
      instructions: alert.message,
      validFrom: toLocalDateTime(alert.validFrom),
      validUntil: toLocalDateTime(alert.validUntil),
      substituteId: alert.substitute_id ?? "",
      channels: { whatsapp: true, website: true },
    });
    setDraftId(alert.id);
    setExpectedUpdatedAt(alert.updatedAt);
    setMessage(`Editando rascunho "${alert.title}".`);
    setError("");
  }

  function startReplacement(alert: AlertRecord) {
    setDraft({
      severity: fromApiSeverity(alert.severity),
      eventId: alert.event_id ?? "",
      sourceId: alert.source_id,
      title: alert.title,
      areas: alert.area_ids,
      instructions: alert.message,
      validFrom: dateTimeLocal(new Date()),
      validUntil: toLocalDateTime(alert.validUntil),
      substituteId: alert.id,
      channels: { whatsapp: true, website: true },
    });
    setDraftId("");
    setExpectedUpdatedAt("");
    setReason("");
    setMessage("Edite o novo conteúdo; o alerta atual só será retirado ao publicar o substituto.");
    setError("");
  }

  const selectedAreaNames = useMemo(
    () =>
      data.areas
        .filter((area) => draft.areas.includes(area.id))
        .map((area) => area.name),
    [data.areas, draft.areas],
  );

  function buildDraftPayload() {
    const validFromDate = new Date(draft.validFrom);
    const validUntilDate = new Date(draft.validUntil);
    if (
      !draft.validFrom ||
      !draft.validUntil ||
      Number.isNaN(validFromDate.getTime()) ||
      Number.isNaN(validUntilDate.getTime())
    ) {
      throw new Error("Informe datas válidas de início e fim da validade.");
    }
    if (!draft.sourceId) {
      throw new Error("Selecione uma fonte de dados ativa.");
    }
    return {
      id: draftId || null,
      expectedUpdatedAt: expectedUpdatedAt || null,
      title: draft.title,
      message: draft.instructions,
      severity: toApiSeverity(draft.severity),
      sourceId: draft.sourceId,
      eventId: draft.eventId || null,
      areaIds: draft.areas,
      validFrom: validFromDate.toISOString(),
      validUntil: validUntilDate.toISOString(),
      substituteId: draft.substituteId || null,
    };
  }

  async function saveDraft() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const payload = buildDraftPayload();
      const result = await jsonRequest({
        action: "save",
        draft: payload,
      });
      setDraftId(result.id);
      setExpectedUpdatedAt(result.updatedAt);
      await refresh();
      setMessage("Rascunho salvo. Revise as áreas e a validade antes de publicar.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao salvar rascunho.");
    } finally {
      setBusy(false);
    }
  }

  async function publishDraft() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const payload = buildDraftPayload();
      const saved = await jsonRequest({
        action: "save",
        draft: payload,
      });
      setDraftId(saved.id);
      setExpectedUpdatedAt(saved.updatedAt);
      await jsonRequest({
        action: "publish",
        id: saved.id,
        expectedUpdatedAt: saved.updatedAt,
        reason: reason || null,
      });
      resetDraft();
      await refresh();
      setMessage("Alerta publicado. Nenhuma mensagem foi enviada por canais externos.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao publicar alerta.");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(alert: AlertRecord) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await jsonRequest({
        action: "withdraw",
        id: alert.id,
        expectedUpdatedAt: alert.updatedAt,
        reason,
      });
      setReason("");
      await refresh();
      setMessage("Alerta retirado da projeção pública.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao retirar alerta.");
    } finally {
      setBusy(false);
    }
  }

  const actionCount = draft.instructions
    .split("\n")
    .map((action) => action.trim())
    .filter(Boolean).length;
  const tooManyActions = actionCount > 3;

  return (
    <div className="alert-page">
      <nav aria-label="Você está em" className="dashboard-breadcrumbs">
        <a href="/mapa-previsao">Mapa e previsão</a>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Novo alerta</span>
      </nav>

      <header className="alert-page-header">
        <div>
          <h1 id="dashboard-title">Novo alerta</h1>
          <p>Rascunho, revisão de abrangência e publicação institucional</p>
        </div>
        <AlertStepper />
      </header>

      <p className="map-demo-notice">
        A publicação habilita o alerta nas projeções públicas aprovadas. Esta tela
        não envia mensagens por WhatsApp, SMS ou outros canais.
      </p>
      {data.simulated && (
        <p className="map-demo-notice">
          A sessão simulada não carrega nem altera alertas operacionais.
        </p>
      )}
      {error && <p className="stock-error" role="alert">{error}</p>}
      {message && <p className="stock-success" role="status">{message}</p>}

      <form
        className="alert-composer-grid"
        onSubmit={(event) => event.preventDefault()}
      >
        <section aria-label="Conteúdo do alerta" className="dashboard-card alert-form-card">
          <AlertSeverityPicker
            onChange={(severity) => updateDraft("severity", severity)}
            value={draft.severity}
          />

          <div className="alert-fields-grid">
            <FormField id="alert-event" label="Evento relacionado">
              <select
                className="form-control"
                id="alert-event"
                onChange={(event) => updateDraft("eventId", event.target.value)}
                value={draft.eventId}
              >
                <option value="">Sem evento vinculado</option>
                {data.events.map((event) => (
                  <option key={event.id} value={event.id}>{event.name}</option>
                ))}
              </select>
            </FormField>
            <FormField id="alert-source" label="Fonte">
              <select
                className="form-control"
                id="alert-source"
                onChange={(event) => updateDraft("sourceId", event.target.value)}
                required
                value={draft.sourceId}
              >
                <option value="">Selecione uma fonte ativa</option>
                {data.sources.map((source) => (
                  <option key={source.id} value={source.id}>{source.name}</option>
                ))}
              </select>
            </FormField>
          </div>
          {data.alerts.some((alert) => alert.status === "publicado") && (
            <FormField id="alert-substitute" label="Substitui alerta publicado">
              <select
                className="form-control"
                id="alert-substitute"
                onChange={(event) => updateDraft("substituteId", event.target.value)}
                value={draft.substituteId}
              >
                <option value="">Não substitui</option>
                {data.alerts
                  .filter((alert) => alert.status === "publicado")
                  .map((alert) => (
                    <option key={alert.id} value={alert.id}>{alert.title}</option>
                  ))}
              </select>
            </FormField>
          )}
          <div className="alert-fields-grid">
            <FormField id="alert-title" label="Título curto">
              <input
                className="form-control"
                id="alert-title"
                maxLength={160}
                onChange={(event) => updateDraft("title", event.target.value)}
                required
                value={draft.title}
              />
            </FormField>
          </div>

          <AlertAreaSelector
            areas={data.areas}
            onChange={(areas) => updateDraft("areas", areas)}
            value={draft.areas}
          />

          <FormField
            hint="Até 3 ações, uma por linha, começando com um verbo."
            id="alert-instructions"
            label="O que a população deve fazer"
          >
            <textarea
              aria-describedby="alert-instructions-hint"
              aria-invalid={tooManyActions}
              className="form-control form-control-textarea"
              id="alert-instructions"
              onChange={(event) => updateDraft("instructions", event.target.value)}
              required
              rows={3}
              value={draft.instructions}
            />
            {tooManyActions && (
              <span className="form-field-error" role="alert">
                Remova ações: o alerta pode conter no máximo três.
              </span>
            )}
          </FormField>

          <div className="alert-fields-grid">
            <FormField id="alert-valid-from" label="Válido a partir de">
              <input
                className="form-control"
                id="alert-valid-from"
                onChange={(event) => updateDraft("validFrom", event.target.value)}
                required
                type="datetime-local"
                value={draft.validFrom}
              />
            </FormField>
            <FormField id="alert-valid-until" label="Válido até">
              <input
                className="form-control"
                id="alert-valid-until"
                onChange={(event) => updateDraft("validUntil", event.target.value)}
                required
                type="datetime-local"
                value={draft.validUntil}
              />
            </FormField>
          </div>
          <AlertChannelSelector
            channels={draft.channels}
            onChange={(channels) => updateDraft("channels", channels)}
          />
        </section>

        <AlertPreview
          areas={selectedAreaNames}
          channels={draft.channels}
          instructions={draft.instructions}
          severityId={draft.severity}
          title={draft.title}
          validUntil={draft.validUntil}
        />
      </form>

      <FormField
        hint="Obrigatório para retirar ou substituir um alerta publicado."
        id="alert-reason"
        label="Motivo da retirada ou substituição"
      >
        <textarea
          className="form-control form-control-textarea"
          id="alert-reason"
          maxLength={500}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          value={reason}
        />
      </FormField>

      <footer className="alert-composer-actions">
        <p>
          <DashboardIcon name="alert-info" size={20} />
          Confira fonte, áreas e validade. Estimativa de alcance e população não
          está disponível.
        </p>
        <div>
          <DashboardButton
            disabled={busy || loading || data.simulated || tooManyActions}
            onClick={saveDraft}
            variant="secondary"
          >
            Salvar rascunho
          </DashboardButton>
          <DashboardButton
            disabled={
              busy ||
              loading ||
              data.simulated ||
              draft.areas.length === 0 ||
              tooManyActions
            }
            onClick={publishDraft}
          >
            Revisar e publicar
          </DashboardButton>
          <DashboardButton
            disabled={busy || loading || data.simulated}
            onClick={resetDraft}
            variant="subtle"
          >
            Novo alerta
          </DashboardButton>
        </div>
      </footer>

      <section
        aria-labelledby="alerts-list-title"
        className="dashboard-card alert-form-card"
      >
        <h2 id="alerts-list-title">Alertas e rascunhos recentes</h2>
        {loading && <p>Carregando alertas…</p>}
        {!loading && data.alerts.length === 0 && (
          <p>Nenhum alerta registrado.</p>
        )}
        <ul className="delivery-summary-list">
          {data.alerts.map((alert) => (
            <li key={alert.id}>
              <div>
                <strong>{alert.title}</strong>
                <span>
                  <StatusBadge variant={alert.status === "publicado" ? "success" : "neutral"}>
                    {alert.status}
                  </StatusBadge>
                  {" · válido até "}
                  {new Intl.DateTimeFormat("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(alert.validUntil))}
                </span>
              </div>
              {alert.status === "rascunho" && (
                <DashboardButton
                  disabled={busy || data.simulated}
                  onClick={() => loadDraft(alert)}
                  variant="secondary"
                >
                  Editar rascunho
                </DashboardButton>
              )}
              {alert.status === "publicado" && (
                <div>
                  <DashboardButton
                    disabled={busy || data.simulated || !reason.trim()}
                    onClick={() => withdraw(alert)}
                    variant="secondary"
                  >
                    Retirar
                  </DashboardButton>
                  <DashboardButton
                    disabled={busy || data.simulated}
                    onClick={() => startReplacement(alert)}
                    variant="subtle"
                  >
                    Criar substituto
                  </DashboardButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
