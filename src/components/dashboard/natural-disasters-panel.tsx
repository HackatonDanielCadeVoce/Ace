import Link from "next/link";
import type {
  DashboardAlertSummary,
  DashboardRecoveryMetric,
  DashboardRecoverySummary,
} from "@/lib/dashboard-summary";

import { DashboardIcon } from "./icon";
import {
  DashboardCard,
  DashboardSectionHeading,
  ProgressBar,
  StatusBadge,
} from "./ui";

interface NaturalDisastersPanelProps {
  activeAlert: DashboardAlertSummary | null;
  recovery: DashboardRecoverySummary;
}

function RecoveryProgress({ metric }: { metric: DashboardRecoveryMetric }) {
  return (
    <div className="recovery-metric">
      <div className="recovery-metric-label">
        <span>{metric.label}</span>
        <span>{metric.formatted}</span>
      </div>
      <ProgressBar label={metric.label} max={metric.total} value={metric.value} />
    </div>
  );
}

export function NaturalDisastersPanel({
  activeAlert,
  recovery,
}: NaturalDisastersPanelProps) {
  return (
    <DashboardCard
      labelledBy="natural-disasters-title"
      className="natural-disasters-panel"
      id="desastres-naturais"
    >
      <DashboardSectionHeading
        action={
          <Link className="dashboard-disabled-link" href="/mapa-previsao">
            Mapa e previsão
          </Link>
        }
        id="natural-disasters-title"
        title="Desastres naturais"
      />

      {activeAlert ? (
        <article aria-label={activeAlert.severityLabel} className="active-alert">
          <div className="active-alert-label">
            <DashboardIcon name={activeAlert.icon} size={20} />
            <strong>{activeAlert.severityLabel}</strong>
          </div>
          <p>
            <strong>{activeAlert.title}</strong>
            <span> · {activeAlert.area} · {activeAlert.validUntil}</span>
          </p>
          <Link
            className="dashboard-button dashboard-button-alert-update"
            href="/alertas/novo"
          >
            Atualizar alerta
          </Link>
        </article>
      ) : (
        <article aria-label="Status dos alertas" className="active-alert active-alert--empty">
          <div className="active-alert-label">
            <DashboardIcon name="alert-info" size={20} />
            <strong>Sem alerta ativo</strong>
          </div>
          <p>Nenhum alerta público publicado dentro do prazo de validade.</p>
          <Link
            className="dashboard-button dashboard-button-secondary"
            href="/alertas/novo"
          >
            Publicar alerta
          </Link>
        </article>
      )}

      <section aria-labelledby="recovery-title" className="recovery-card">
        <DashboardSectionHeading
          action={<StatusBadge variant="success">Depois</StatusBadge>}
          className="recovery-heading"
          id="recovery-title"
          level={3}
          title={recovery.title}
        />
        {recovery.metrics.map((metric) => (
          <RecoveryProgress key={metric.label} metric={metric} />
        ))}
        <div className="recovery-links">
          <Link className="dashboard-disabled-link" href="/entregas-recursos">
            Coordenar entregas
          </Link>
          <Link className="dashboard-disabled-link" href="/mapeamento-danos">
            Ver mapeamento de danos
          </Link>
        </div>
      </section>
    </DashboardCard>
  );
}
