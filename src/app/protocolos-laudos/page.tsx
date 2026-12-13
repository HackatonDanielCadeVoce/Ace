import { DashboardFrame } from "@/components/dashboard/frame";
import { ProtocolsDashboard } from "@/components/dashboard/protocols/protocols-dashboard";
import { listProtocols, parseProtocolListQuery } from "@/lib/protocols";
import { requireOperator } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

interface ProtocolsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ProtocolsPage({
  searchParams,
}: ProtocolsPageProps) {
  const [operator, values] = await Promise.all([
    requireOperator("protocols"),
    searchParams,
  ]);
  const query = parseProtocolListQuery(values);
  const data = await listProtocols(operator, query);

  return (
    <DashboardFrame activeItem="protocols">
      {operator.simulation && <p className="map-demo-notice">Protocolos fictícios para demonstração, sem consulta ao banco. Os filtros e detalhes usam apenas esses exemplos.</p>}
      <ProtocolsDashboard data={data} query={query} />
    </DashboardFrame>
  );
}
