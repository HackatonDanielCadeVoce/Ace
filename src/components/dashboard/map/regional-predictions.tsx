import type { regionalPredictionsDemo } from "@/data/map-demo";

import { DashboardIcon } from "../icon";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
  StatusBadge,
} from "../ui";

interface RegionalPredictionsProps {
  regions: typeof regionalPredictionsDemo;
}

export function RegionalPredictions({ regions }: RegionalPredictionsProps) {
  return (
    <DashboardCard
      labelledBy="regional-predictions-title"
      className="regional-predictions-card"
      id="lista-regional"
    >
      <DashboardSectionHeading
        id="regional-predictions-title"
        title="Predição por região"
      />
      <ul className="regional-predictions-list">
        {regions.map((region) => (
          <li key={region.region}>
            <div className="regional-prediction-heading">
              <strong>{region.region}</strong>
              <StatusBadge variant={region.tone}>{region.status}</StatusBadge>
            </div>
            <p>{region.description}</p>
          </li>
        ))}
      </ul>
      <p className="prediction-model-note">
        Modelo preditivo demonstrativo. Os resultados reais dependem da
        integração com dados meteorológicos, geográficos e históricos validados.
      </p>
      <DashboardButton
        className="prediction-cta"
        disabled
        title="A criação de alertas será implementada em uma próxima etapa"
      >
        <DashboardIcon name="megaphone" size={19} />
        Criar alerta a partir da predição
      </DashboardButton>
    </DashboardCard>
  );
}
