import type { PublicMapData } from "@/lib/public-map";

import { DashboardCard, DashboardSectionHeading } from "../ui";

export function RegionalPredictions({ data }: { data: PublicMapData }) {
  return (
    <DashboardCard
      className="regional-predictions-card"
      labelledBy="regional-predictions-title"
    >
      <DashboardSectionHeading
        id="regional-predictions-title"
        title="Dados públicos disponíveis"
      />
      {data.simulated ? (
        <p>A sessão simulada não carrega dados operacionais.</p>
      ) : (
        <ul className="regional-predictions-list">
          <li>
            <div>
              <strong>Áreas vigentes</strong>
              <p>{data.areas.length} projeções geográficas públicas</p>
            </div>
          </li>
          <li>
            <div>
              <strong>Abrigos em operação</strong>
              <p>{data.shelters.length} pontos públicos com localização disponível</p>
            </div>
          </li>
          <li>
            <div>
              <strong>Alertas ativos</strong>
              <p>{data.alerts.length} alertas dentro da validade</p>
            </div>
          </li>
        </ul>
      )}
      <p className="prediction-model-note">
        Os números refletem apenas views públicas do banco; previsão
        meteorológica e ocupação de abrigos não estão publicadas.
      </p>
    </DashboardCard>
  );
}
