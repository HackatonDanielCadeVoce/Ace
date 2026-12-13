import { DashboardCard, DashboardSectionHeading, StatusBadge } from "../ui";

interface DamageAggregate {
  neighborhood: string;
  category: string;
  nature: "declarado" | "verificado";
  propertyCount: number;
}

interface AffectedAreasTableProps {
  aggregates: DamageAggregate[];
  loading: boolean;
}

const categoryLabels: Record<string, string> = {
  cobertura: "Cobertura",
  estrutura: "Estrutura",
  bens_domesticos: "Bens domésticos",
  infraestrutura: "Infraestrutura",
  outro: "Outro",
};

export function AffectedAreasTable({
  aggregates,
  loading,
}: AffectedAreasTableProps) {
  return (
    <DashboardCard
      className="affected-areas-card"
      labelledBy="affected-areas-title"
    >
      <DashboardSectionHeading
        id="affected-areas-title"
        title="Danos por bairro e categoria"
      />
      {loading && <p>Carregando agregados…</p>}
      {!loading && aggregates.length === 0 && (
        <p>Não há grupos com cinco ou mais imóveis distintos para este evento.</p>
      )}
      {!loading && aggregates.length > 0 && (
        <div className="affected-areas-table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Bairro</th>
                <th scope="col">Categoria</th>
                <th scope="col">Procedência</th>
                <th scope="col">Imóveis distintos</th>
              </tr>
            </thead>
            <tbody>
              {aggregates.map((item) => (
                <tr
                  key={`${item.neighborhood}:${item.category}:${item.nature}`}
                >
                  <th scope="row">{item.neighborhood}</th>
                  <td>{categoryLabels[item.category] ?? item.category}</td>
                  <td>
                    <StatusBadge
                      variant={item.nature === "verificado" ? "success" : "info"}
                    >
                      {item.nature === "verificado" ? "Verificado" : "Declarado"}
                    </StatusBadge>
                  </td>
                  <td className="damage-count-cell">{item.propertyCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
