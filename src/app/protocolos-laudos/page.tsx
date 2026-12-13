import { DashboardFrame } from "@/components/dashboard/frame";
import { ProtocolsDashboard } from "@/components/dashboard/protocols/protocols-dashboard";
import { listActiveAgenciesForProtocol } from "@/lib/protocol-creation";
import { listProtocols, parseProtocolListQuery } from "@/lib/protocols";
import { hasAnyPermission, requireOperator } from "@/lib/operator-auth";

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
  const [data, agencies] = await Promise.all([
    listProtocols(operator, query),
    listActiveAgenciesForProtocol(operator),
  ]);

  const canCreateProtocol =
    !operator.simulation &&
    hasAnyPermission(operator, ["protocolo.gerenciar", "ocorrencia.escrever"]);

  return (
    <DashboardFrame activeItem="protocols">
      {operator.simulation && (
        <p className="map-demo-notice">
          Protocolos fictícios para demonstração, sem consulta ao banco. Os filtros e detalhes usam apenas esses exemplos.
        </p>
      )}
      <ProtocolsDashboard
        agencies={agencies}
        canCreateProtocol={canCreateProtocol}
        data={data}
        query={query}
        simulated={Boolean(operator.simulation)}
      />
    </DashboardFrame>
  );
}
