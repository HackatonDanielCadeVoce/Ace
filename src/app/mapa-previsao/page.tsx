import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardFrame } from "@/components/dashboard/frame";
import { ForecastTable } from "@/components/dashboard/map/forecast-table";
import { MapPanel } from "@/components/dashboard/map/map-panel";
import { RegionalPredictions } from "@/components/dashboard/map/regional-predictions";
import { StatusBadge } from "@/components/dashboard/ui";
import { requireOperator } from "@/lib/operator-auth";
import { getPublicMapData } from "@/lib/public-map";

export default async function MapForecastPage() {
  const operator = await requireOperator("map");
  const data = await getPublicMapData(operator);

  return (
    <DashboardFrame activeItem="map">
      <DashboardHeader
        action={<StatusBadge variant="info">Antes</StatusBadge>}
        description="Antes do desastre · alertas, áreas e abrigos publicados"
        title="Mapa e previsão"
      />
      <p className="map-demo-notice">
        Dados publicados e válidos consultados no servidor. A previsão está
        indisponível até integrar uma fonte autorizada.
      </p>
      {data.simulated && (
        <p className="map-demo-notice">
          A sessão simulada não carrega dados operacionais.
        </p>
      )}
      <div className="map-dashboard-grid">
        <MapPanel data={data} />
        <div className="map-side-column">
          <ForecastTable />
          <RegionalPredictions data={data} />
        </div>
      </div>
    </DashboardFrame>
  );
}
