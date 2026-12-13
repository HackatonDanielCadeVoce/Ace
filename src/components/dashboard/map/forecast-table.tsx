import { DashboardCard, DashboardSectionHeading } from "../ui";

export function ForecastTable() {
  return (
    <DashboardCard className="forecast-card" labelledBy="forecast-title">
      <DashboardSectionHeading
        id="forecast-title"
        title="Previsão para 72 horas"
      />
      <p className="map-card-note">
        Não há fonte de previsão autorizada disponível nesta integração. Nenhum
        valor demonstrativo é exibido como previsão oficial.
      </p>
    </DashboardCard>
  );
}
