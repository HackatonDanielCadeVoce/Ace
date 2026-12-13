import type { LiveForecastDto } from "@/lib/engine-client";
import { DashboardCard, DashboardSectionHeading } from "../ui";

function formatDay(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function ForecastTable({
  liveForecast = null,
}: {
  liveForecast?: LiveForecastDto | null;
}) {
  if (!liveForecast) {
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

  const days = Array.isArray(liveForecast.forecast_days)
    ? liveForecast.forecast_days
    : [];
  const { summary_72h: summary } = liveForecast;

  return (
    <DashboardCard className="forecast-card" labelledBy="forecast-title">
      <DashboardSectionHeading
        id="forecast-title"
        title="Previsão para 72 horas"
      />
      <p className="map-card-note">
        Chuva 72 h: {summary.pelotas_rain_72h_total_mm.toFixed(1)} mm · Pico
        vento S/SE: {summary.pelotas_wind_sse_peak_kmh.toFixed(1)} km/h · Nível
        lagunar est.: {summary.estimated_water_level_rel_m.toFixed(2)} m
      </p>
      {days.length > 0 && (
        <div className="forecast-table-scroll">
          <table className="forecast-table">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Chuva (mm)</th>
                <th scope="col">Vento máx. (km/h)</th>
                <th scope="col">Vento S/SE (km/h)</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.date}>
                  <td>{formatDay(day.date)}</td>
                  <td>{day.rain_mm.toFixed(1)}</td>
                  <td>{day.wind_max_kmh.toFixed(1)}</td>
                  <td>{day.wind_sse_kmh.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="prediction-model-note">
        Fonte experimental ({liveForecast.live_online ? "tempo real" : "fallback local"}):{" "}
        {liveForecast.source_label}. Não substitui alertas oficiais nem dados publicados em publico.*.
      </p>
    </DashboardCard>
  );
}
