import { DashboardCard, DashboardLink, DashboardSectionHeading } from "../ui";

interface NamedResource {
  id: string;
  name: string;
  active?: boolean;
}

interface DeliveriesOverviewProps {
  organizations: NamedResource[];
  suppliers: NamedResource[];
  teams?: (NamedResource & { active: boolean })[];
}

export function DeliveriesOverview({
  organizations,
  suppliers,
  teams,
}: DeliveriesOverviewProps) {
  const activeSuppliersCount = suppliers.filter((s) => s.active !== false).length;

  return (
    <div className="deliveries-overview">
      <DashboardCard
        className="delivery-overview-card material-stock-card"
        labelledBy="material-stock-title"
      >
        <DashboardSectionHeading
          id="material-stock-title"
          title="Banco de materiais"
        />
        <p>Consulte saldos e registre operações de estoque.</p>
        <DashboardLink href="/estoque" variant="secondary">
          Abrir estoque
        </DashboardLink>
      </DashboardCard>

      {teams && (
        <DashboardCard
          className="delivery-overview-card"
          labelledBy="delivery-teams-overview-title"
        >
          <DashboardSectionHeading
            id="delivery-teams-overview-title"
            title={`Equipes (${teams.length})`}
          />
          <ul className="delivery-summary-list">
            {teams.map((team) => (
              <li key={team.id}>
                <div>
                  <strong>{team.name}</strong>
                  <span>{team.active ? "Ativa" : "Inativa"}</span>
                </div>
              </li>
            ))}
            {!teams.length && <li>Nenhuma equipe disponível no seu órgão.</li>}
          </ul>
        </DashboardCard>
      )}

      <DashboardCard
        className="delivery-overview-card"
        labelledBy="delivery-resources-overview-title"
      >
        <DashboardSectionHeading
          id="delivery-resources-overview-title"
          title="Recursos vinculados"
        />
        <p>{organizations.length} órgão(s) ativo(s) disponíveis.</p>
        <p>{activeSuppliersCount} fornecedor(es) ativo(s) disponível(is).</p>
      </DashboardCard>
    </div>
  );
}
