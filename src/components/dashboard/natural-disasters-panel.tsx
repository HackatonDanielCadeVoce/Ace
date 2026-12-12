import type { dashboardDemo } from "@/data/dashboard-demo";

import { DashboardIcon } from "./icon";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
  DisabledLink,
  ProgressBar,
  StatusBadge,
} from "./ui";

type Recovery = (typeof dashboardDemo.recovery)["metrics"][number];
type ActiveAlert = typeof dashboardDemo.activeAlert;

interface NaturalDisastersPanelProps {
  activeAlert: ActiveAlert;
  recovery: typeof dashboardDemo.recovery;
}

function RecoveryProgress({ metric }: { metric: Recovery }) {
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
        action={<DisabledLink>Mapa e previsão</DisabledLink>}
        id="natural-disasters-title"
        title="Desastres naturais"
      />

      <article aria-label="Alerta severo demonstrativo" className="active-alert">
        <div className="active-alert-label">
          <DashboardIcon name="alert-severe" size={20} />
          <strong>Alerta severo</strong>
        </div>
        <p>
          <strong>{activeAlert.title}</strong>
          <span> · {activeAlert.area} · {activeAlert.validUntil}</span>
        </p>
        <DashboardButton
          disabled
          title="A atualização de alertas estará disponível em uma próxima etapa"
          variant="alert-update"
        >
          Atualizar alerta
        </DashboardButton>
      </article>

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
          <DisabledLink>Coordenar entregas</DisabledLink>
          <DisabledLink>Ver mapeamento de danos</DisabledLink>
        </div>
      </section>
    </DashboardCard>
  );
}
