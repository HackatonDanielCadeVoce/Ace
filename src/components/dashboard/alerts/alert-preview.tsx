import { alertSeverities } from "@/data/alert-demo";

import { DashboardIcon } from "../icon";
import { StatusBadge } from "../ui";

interface AlertPreviewProps {
  channels: {
    whatsapp: boolean;
    website: boolean;
  };
  instructions: string;
  severityId: (typeof alertSeverities)[number]["id"];
  areas: readonly string[];
  title: string;
  validUntil: string;
}

function formatValidUntil(value: string) {
  if (!value) {
    return "Horário não informado";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Horário não informado";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function normalizeSms(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

export function AlertPreview({
  areas,
  channels,
  instructions,
  severityId,
  title,
  validUntil,
}: AlertPreviewProps) {
  const normalizedSeverityId =
    severityId === ("alerta" as string)
      ? "severo"
      : severityId === ("emergencia" as string)
        ? "extremo"
        : severityId;
  const severity =
    alertSeverities.find((item) => item.id === normalizedSeverityId) ??
    alertSeverities[0];

  const areaSummary = areas.length
    ? areas.join(", ")
    : "Área ainda não selecionada";
  const actionLines = instructions
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const expiresAt = formatValidUntil(validUntil);
  const smsText = normalizeSms(
    `DEFESA CIVIL PELOTAS: ALERTA ${severity.messageLabel}. ${title}. ${areaSummary}. ${
      actionLines[0] ?? "Acompanhe os canais oficiais."
    } Emergencia 199.`,
  );

  return (
    <aside aria-labelledby="alert-preview-title" className="alert-previews">
      <h2 id="alert-preview-title">Prévia por canal</h2>
      {channels.whatsapp && (
        <section className="alert-preview-card">
          <h3>WhatsApp</h3>
          <p className="alert-preview-message">
            <strong>ALERTA {severity.messageLabel} · Defesa Civil de Pelotas</strong>
            {"\n"}
            {title || "Título do alerta"}
            {" · "}
            {areaSummary}
            {", válido até "}
            {expiresAt}
            {"\n"}
            {actionLines.length > 0
              ? actionLines.map((action, index) => `${index + 1}. ${action}`).join("\n")
              : "Inclua orientações para a população."}
            {"\n"}
            Emergência: 199.
          </p>
        </section>
      )}
      {channels.website && (
        <section className="alert-preview-card">
          <h3>App e site</h3>
          <div className={`public-alert-preview public-alert-${severityId}`}>
            <p className="public-alert-level">
              <DashboardIcon name={severity.icon} size={22} />
              Alerta {severity.label.toLowerCase()}
            </p>
            <strong>{title || "Título do alerta"}</strong>
            <p>
              {areaSummary} · válido até {expiresAt}
            </p>
          </div>
        </section>
      )}
      <section className="alert-preview-card">
        <div className="sms-preview-heading">
          <h3>SMS · obrigatório</h3>
          <StatusBadge variant={smsText.length <= 160 ? "success" : "danger"}>
            {smsText.length} de 160 caracteres
          </StatusBadge>
        </div>
        <p aria-live="polite" className="alert-preview-message sms-preview-message">
          {smsText}
        </p>
        {smsText.length > 160 && (
          <p className="sms-length-error" role="alert">
            A mensagem excede o limite de 160 caracteres.
          </p>
        )}
      </section>
    </aside>
  );
}
