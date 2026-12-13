import { DashboardCard, DashboardLink, DashboardSectionHeading } from "../ui";

interface NamedResource {
  id: string;
  name: string;
}

interface DeliveriesOverviewProps {
  organizations: NamedResource[];
  suppliers: NamedResource[];
}

export function DeliveriesOverview({
  organizations,
  suppliers,
}: DeliveriesOverviewProps) {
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

      <DashboardCard
        className="delivery-overview-card"
        labelledBy="delivery-resources-overview-title"
      >
        <DashboardSectionHeading
          id="delivery-resources-overview-title"
          title="Recursos vinculados"
        />
        <p>{organizations.length} órgão(s) em protocolos no seu escopo.</p>
        <p>{suppliers.length} fornecedor(es) ativo(s) disponível(is).</p>
      </DashboardCard>
    </div>
  );
}
