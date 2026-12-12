"use client";

import { useState } from "react";

import {
  alertDraftDefaults,
  type AlertSeverity,
} from "@/data/alert-demo";

import { AlertAreaSelector } from "./alert-area-selector";
import { AlertChannelSelector } from "./alert-channel-selector";
import { AlertPreview } from "./alert-preview";
import { AlertSeverityPicker } from "./alert-severity-picker";
import { AlertStepper } from "./alert-stepper";
import { DashboardIcon } from "../icon";
import { FormField, DashboardButton } from "../ui";

interface AlertDraftState {
  severity: AlertSeverity;
  eventType: string;
  title: string;
  areas: string[];
  instructions: string;
  validUntil: string;
  channels: {
    whatsapp: boolean;
    website: boolean;
  };
}

export function AlertComposer() {
  const [draft, setDraft] = useState<AlertDraftState>({
    ...alertDraftDefaults,
    areas: [...alertDraftDefaults.areas],
    channels: { ...alertDraftDefaults.channels },
  });

  function updateDraft<Key extends keyof AlertDraftState>(
    key: Key,
    value: AlertDraftState[Key],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function preventSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
          <p>Durante o desastre · um formulário gera as mensagens de todos os canais</p>
        </div>
        <AlertStepper />
      </header>

      <p className="map-demo-notice">
        Prévia demonstrativa. Este formulário não publica nem envia alertas.
      </p>

      <form className="alert-composer-grid" onSubmit={preventSubmit}>
        <section aria-label="Conteúdo do alerta" className="dashboard-card alert-form-card">
          <AlertSeverityPicker
            onChange={(severity) => updateDraft("severity", severity)}
            value={draft.severity}
          />

          <div className="alert-fields-grid">
            <FormField id="alert-event" label="Tipo de evento">
              <select
                className="form-control"
                id="alert-event"
                onChange={(event) => updateDraft("eventType", event.target.value)}
                value={draft.eventType}
              >
                <option>Vendaval e granizo</option>
                <option>Enchente</option>
                <option>Ciclone</option>
                <option>Tempestade</option>
              </select>
            </FormField>
            <FormField id="alert-title" label="Título curto">
              <input
                className="form-control"
                id="alert-title"
                maxLength={70}
                onChange={(event) => updateDraft("title", event.target.value)}
                value={draft.title}
              />
            </FormField>
          </div>

          <AlertAreaSelector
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
            <FormField id="alert-valid-until" label="Válido até">
              <input
                className="form-control"
                id="alert-valid-until"
                onChange={(event) => updateDraft("validUntil", event.target.value)}
                type="datetime-local"
                value={draft.validUntil}
              />
            </FormField>
            <AlertChannelSelector
              channels={draft.channels}
              onChange={(channels) => updateDraft("channels", channels)}
            />
          </div>
        </section>

        <AlertPreview
          areas={draft.areas}
          channels={draft.channels}
          instructions={draft.instructions}
          severityId={draft.severity}
          title={draft.title}
          validUntil={draft.validUntil}
        />
      </form>

      <footer className="alert-composer-actions">
        <p>
          <DashboardIcon name="alert-info" size={20} />
          Nada é enviado nesta etapa. Revisão de alcance e publicação ainda não
          estão conectadas.
        </p>
        <div>
          <DashboardButton
            disabled
            title="O salvamento de rascunhos será habilitado após a integração"
            variant="secondary"
          >
            Salvar rascunho
          </DashboardButton>
          <DashboardButton
            disabled
            title="A revisão de alcance estará disponível em uma próxima etapa"
          >
            Revisar alcance
          </DashboardButton>
        </div>
      </footer>
    </div>
  );
}
