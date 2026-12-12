import { affectedAreasDemo } from "@/data/damage-demo";

import {
  DashboardCard,
  DashboardSectionHeading,
  ProgressBar,
} from "../ui";

export function AffectedAreasTable() {
  return (
    <DashboardCard
      className="affected-areas-card"
      labelledBy="affected-areas-title"
    >
      <DashboardSectionHeading
        id="affected-areas-title"
        title="Áreas afetadas"
      />
      <div className="affected-areas-table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Bairro</th>
              <th scope="col">Imóveis</th>
              <th scope="col">Vulneráveis</th>
              <th scope="col">Atendidos</th>
            </tr>
          </thead>
          <tbody>
            {affectedAreasDemo.map((area) => (
              <tr key={area.neighborhood}>
                <th scope="row">{area.neighborhood}</th>
                <td>{area.properties}</td>
                <td>{area.vulnerableFamilies}</td>
                <td>
                  <div className="damage-attendance">
                    <ProgressBar
                      className="damage-attendance-progress"
                      label={`${area.neighborhood} atendido`}
                      max={100}
                      value={area.attended}
                    />
                    <span>{area.attended}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardCard>
  );
}
