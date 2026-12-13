import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardFrame } from "@/components/dashboard/frame";
import { PredictiveWorkspace } from "@/components/dashboard/map/predictive-workspace";
import { StatusBadge } from "@/components/dashboard/ui";
import {
  obterContextoPreditivoEngine,
  obterPrevisao72hEngine,
} from "@/lib/engine-client";
import { requireOperator } from "@/lib/operator-auth";
import { getPublicMapData } from "@/lib/public-map";

export const dynamic = "force-dynamic";

export default async function MapForecastPage() {
  const operator = await requireOperator("map");
  const [data, initialContext, liveForecast] = await Promise.all([
    getPublicMapData(operator),
    obterContextoPreditivoEngine(),
    obterPrevisao72hEngine(),
  ]);

  return (
    <DashboardFrame activeItem="map">
      <DashboardHeader
        action={<StatusBadge variant="info">Antes · Motor Minuano</StatusBadge>}
        description="Simulação territorial (DEM + TWI urbano), malha viária OSM 10×, Monte Carlo 72h, IA (Hurdle + ExtraTrees + CQR + XAI) e projeções oficiais"
        title="Mapa e previsão"
      />
      {data.simulated && (
        <p className="map-demo-notice">
          A sessão simulada não carrega projeções oficiais do PostgreSQL.
        </p>
      )}
      <PredictiveWorkspace
        initialContext={initialContext}
        initialForecast={liveForecast}
        publicData={data}
      />
    </DashboardFrame>
  );
}
