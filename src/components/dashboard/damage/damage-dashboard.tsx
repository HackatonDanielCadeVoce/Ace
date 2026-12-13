"use client";

import { useEffect, useState, type FormEvent } from "react";

import { DashboardHeader } from "../dashboard-header";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
  FormField,
  StatusBadge,
} from "../ui";
import { AffectedAreasTable } from "./affected-areas-table";

interface DamageEvent {
  id: string;
  name: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
}

interface VerificationTarget {
  occurrenceId: string;
  protocolNumber: string;
  propertyId: string;
  neighborhood: string | null;
  label: string;
}

interface DamageAggregate {
  neighborhood: string;
  category: string;
  nature: "declarado" | "verificado";
  propertyCount: number;
}

interface DamageData {
  simulated: boolean;
  canVerify: boolean;
  events: DamageEvent[];
  selectedEventId: string | null;
  aggregates: DamageAggregate[];
  verificationTargets: VerificationTarget[];
}

const categories = [
  ["cobertura", "Cobertura"],
  ["estrutura", "Estrutura"],
  ["bens_domesticos", "Bens domésticos"],
  ["infraestrutura", "Infraestrutura"],
  ["outro", "Outro"],
] as const;

const emptyData: DamageData = {
  simulated: false,
  canVerify: false,
  events: [],
  selectedEventId: null,
  aggregates: [],
  verificationTargets: [],
};

export function DamageDashboard() {
  const [data, setData] = useState<DamageData>(emptyData);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [selectedTarget, setSelectedTarget] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(eventId?: string) {
    const url = eventId
      ? `/api/interno/danos?eventId=${encodeURIComponent(eventId)}`
      : "/api/interno/danos";
    const response = await fetch(url, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error ?? "Falha ao carregar os danos.");
    }
    setData(result as DamageData);
    setSelectedEventId(result.selectedEventId ?? "");
    setSelectedTarget("");
  }

  useEffect(() => {
    let active = true;
    fetch("/api/interno/danos", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "Falha ao carregar os danos.");
        }
        if (active) {
          setData(result as DamageData);
          setSelectedEventId(result.selectedEventId ?? "");
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Falha ao carregar os danos.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function selectEvent(eventId: string) {
    setSelectedEventId(eventId);
    setError("");
    setLoading(true);
    try {
      await load(eventId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao carregar os danos.");
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const target = data.verificationTargets.find(
      (item) => `${item.occurrenceId}:${item.propertyId}` === selectedTarget,
    );
    if (!target) {
      setBusy(false);
      setError("Selecione uma ocorrência e um imóvel vinculados.");
      return;
    }
    try {
      const response = await fetch("/api/interno/danos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: selectedEventId,
          occurrenceId: target.occurrenceId,
          propertyId: target.propertyId,
          category: form.get("category"),
          description: form.get("description"),
          quantity: form.get("quantity") || null,
          unit: form.get("unit") || null,
          evaluation: form.get("evaluation"),
          reason: form.get("reason"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Falha ao salvar verificação.");
      formElement.reset();
      setSelectedTarget("");
      await load(selectedEventId);
      setMessage("Verificação registrada com autoria e auditoria.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao salvar verificação.");
    } finally {
      setBusy(false);
    }
  }

  const selectedEvent = data.events.find((event) => event.id === selectedEventId);

  return (
    <div className="damage-page">
      <DashboardHeader
        description="Depois do desastre · histórico agregado de danos declarados e verificados"
        showDefaultAction={false}
        title="Mapeamento de danos"
      />
      <div className="damage-event-toolbar">
        <FormField className="damage-event-field" id="damage-event" label="Evento">
          <select
            className="form-control"
            id="damage-event"
            onChange={(event) => void selectEvent(event.target.value)}
            value={selectedEventId}
          >
            {data.events.map((damageEvent) => (
              <option key={damageEvent.id} value={damageEvent.id}>
                {damageEvent.name}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <p className="map-demo-notice">
        Dados reais do evento selecionado. Grupos com menos de cinco imóveis
        distintos são suprimidos; nenhum endereço ou descrição individual é exibido.
        {selectedEvent ? ` Situação do evento: ${selectedEvent.status}.` : ""}
      </p>
      {data.simulated && (
        <p className="map-demo-notice">
          A sessão simulada não carrega dados de ocorrências ou danos.
        </p>
      )}
      {error && <p className="stock-error" role="alert">{error}</p>}
      {message && <p className="stock-success" role="status">{message}</p>}

      <AffectedAreasTable
        aggregates={data.aggregates}
        loading={loading}
      />

      {data.canVerify && !data.simulated && (
        <DashboardCard
          className="damage-verification-card"
          labelledBy="damage-verify-title"
        >
          <DashboardSectionHeading
            action={<StatusBadge variant="info">Auditoria obrigatória</StatusBadge>}
            id="damage-verify-title"
            title="Registrar dano verificado"
          />
          <p className="damage-verification-hint">
            O registro preserva a autoria, a data e o motivo da avaliação; não
            altera nem substitui informações declaradas anteriormente. Campos com
            * são obrigatórios.
          </p>

          {data.verificationTargets.length === 0 ? (
            <p className="damage-verification-empty">
              Nenhum imóvel vinculado a protocolo deste evento está no seu escopo.
            </p>
          ) : (
            <form className="damage-verify-form" onSubmit={submit}>
              <div className="damage-verify-row damage-verify-row-primary">
                <FormField id="damage-target" label="Protocolo e imóvel *">
                  <select
                    className="form-control"
                    disabled={busy}
                    id="damage-target"
                    onChange={(event) => setSelectedTarget(event.target.value)}
                    required
                    value={selectedTarget}
                  >
                    <option value="">Selecione um protocolo e imóvel</option>
                    {data.verificationTargets.map((target) => (
                      <option
                        key={`${target.occurrenceId}:${target.propertyId}`}
                        value={`${target.occurrenceId}:${target.propertyId}`}
                      >
                        {target.label}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField id="damage-category" label="Categoria *">
                  <select
                    className="form-control"
                    disabled={busy}
                    id="damage-category"
                    name="category"
                    required
                  >
                    {categories.map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="damage-verify-row">
                <FormField
                  hint="Descreva o dano físico constatado no local."
                  id="damage-description"
                  label="Descrição observada *"
                >
                  <textarea
                    className="form-control form-control-textarea"
                    disabled={busy}
                    id="damage-description"
                    maxLength={2000}
                    name="description"
                    placeholder="Ex.: Destelhamento parcial em dois cômodos com infiltração no forro."
                    required
                    rows={3}
                  />
                </FormField>

                <FormField
                  hint="Informe a conclusão técnica da vistoria ou conferência."
                  id="damage-evaluation"
                  label="Avaliação técnica *"
                >
                  <textarea
                    className="form-control form-control-textarea"
                    disabled={busy}
                    id="damage-evaluation"
                    maxLength={2000}
                    name="evaluation"
                    placeholder="Ex.: Dano compatível com rajadas S/SE; necessária cobertura provisória com lona."
                    required
                    rows={3}
                  />
                </FormField>
              </div>

              <div className="damage-verify-row">
                <FormField
                  hint="Preencha apenas quando o dano for mensurável."
                  id="damage-quantity"
                  label="Quantidade (opcional)"
                >
                  <input
                    className="form-control"
                    disabled={busy}
                    id="damage-quantity"
                    min="0.001"
                    name="quantity"
                    placeholder="Ex.: 12"
                    step="0.001"
                    type="number"
                  />
                </FormField>

                <FormField
                  hint="Obrigatória quando houver quantidade informada."
                  id="damage-unit"
                  label="Unidade (se houver quantidade)"
                >
                  <input
                    className="form-control"
                    disabled={busy}
                    id="damage-unit"
                    maxLength={30}
                    name="unit"
                    placeholder="Ex.: telhas, m², itens"
                  />
                </FormField>
              </div>

              <FormField
                hint="Justificativa registrada no log de auditoria."
                id="damage-reason"
                label="Motivo da verificação *"
              >
                <textarea
                  className="form-control form-control-textarea"
                  disabled={busy}
                  id="damage-reason"
                  maxLength={500}
                  name="reason"
                  placeholder="Ex.: Vistoria técnica em campo após relato recebido."
                  required
                  rows={2}
                />
              </FormField>

              <div className="damage-verify-actions">
                <span className="damage-verify-audit-note">
                  Dados individuais permanecem restritos ao órgão e não são exibidos nos agregados.
                </span>
                <div className="damage-verify-buttons">
                  <DashboardButton
                    disabled={busy}
                    onClick={() => {
                      setSelectedTarget("");
                      setError("");
                      setMessage("");
                    }}
                    type="reset"
                    variant="secondary"
                  >
                    Limpar
                  </DashboardButton>
                  <DashboardButton
                    disabled={busy || loading || !selectedEventId}
                    type="submit"
                  >
                    {busy ? "Salvando…" : "Registrar verificação"}
                  </DashboardButton>
                </div>
              </div>
            </form>
          )}
        </DashboardCard>
      )}
      {!data.canVerify && !data.simulated && (
        <p className="map-demo-notice">
          A permissão ocorrencia.escrever é necessária para registrar danos verificados.
        </p>
      )}
      {!loading && data.events.length === 0 && (
        <p>Nenhum evento cadastrado.</p>
      )}
    </div>
  );
}
