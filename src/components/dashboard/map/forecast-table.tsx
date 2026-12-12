import type { forecastDemo } from "@/data/map-demo";

import {
  DashboardCard,
  DashboardSectionHeading,
  StatusBadge,
} from "../ui";

interface ForecastTableProps {
  forecast: typeof forecastDemo;
}

export function ForecastTable({ forecast }: ForecastTableProps) {
  return (
    <DashboardCard
      className="forecast-card"
      labelledBy="forecast-title"
    >
      <DashboardSectionHeading
        id="forecast-title"
        title="Previsão para 72 horas"
      />
      <p className="map-card-note">Valores fictícios para demonstração</p>
      <div className="forecast-table-scroll">
        <table className="forecast-table">
          <thead>
            <tr>
              <th scope="col">Período</th>
              <th scope="col">Chuva</th>
              <th scope="col">Vento</th>
              <th scope="col">Granizo</th>
            </tr>
          </thead>
          <tbody>
            {forecast.map((entry) => (
              <tr key={entry.period}>
                <td>{entry.period}</td>
                <td>{entry.rain}</td>
                <td>
                  {entry.period.startsWith("Hoje") ? <strong>{entry.wind}</strong> : entry.wind}
                </td>
                <td>
                  {entry.hail === "Provável" ? (
                    <StatusBadge variant="warning">{entry.hail}</StatusBadge>
                  ) : (
                    <span className="muted-text">{entry.hail}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardCard>
  );
}
