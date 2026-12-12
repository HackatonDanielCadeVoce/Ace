import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardFrame } from "@/components/dashboard/frame";
import { ForecastTable } from "@/components/dashboard/map/forecast-table";
import { MapPanel } from "@/components/dashboard/map/map-panel";
import { RegionalPredictions } from "@/components/dashboard/map/regional-predictions";
import { StatusBadge } from "@/components/dashboard/ui";
import {
  forecastDemo,
  regionalPredictionsDemo,
} from "@/data/map-demo";

export default function MapForecastPage() {
  return (
    <DashboardFrame activeItem="map">
      <DashboardHeader
        action={<StatusBadge variant="info">Antes</StatusBadge>}
        description="Antes do desastre · informações públicas e predição de eventos"
        title="Mapa e previsão"
      />
      <p className="map-demo-notice">
        Demonstração visual: mapa, previsão e indicadores abaixo não são dados
        oficiais nem atualizados em tempo real.
      </p>
      <div className="map-dashboard-grid">
        <MapPanel />
        <div className="map-side-column">
          <ForecastTable forecast={forecastDemo} />
          <RegionalPredictions regions={regionalPredictionsDemo} />
        </div>
      </div>
    </DashboardFrame>
  );
}
