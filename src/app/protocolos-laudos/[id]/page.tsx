import { notFound } from "next/navigation";

import { DashboardFrame } from "@/components/dashboard/frame";
import { ProtocolDetailDashboard } from "@/components/dashboard/protocols/protocol-detail-dashboard";
import { requireOperator } from "@/lib/operator-auth";
import { getProtocolDetail } from "@/lib/protocols";

export const dynamic = "force-dynamic";

interface ProtocolDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProtocolDetailPage({
  params,
}: ProtocolDetailPageProps) {
  const [{ id }, operator] = await Promise.all([
    params,
    requireOperator("protocols"),
  ]);
  const protocol = await getProtocolDetail(operator, id);

  if (!protocol) {
    notFound();
  }
  return (
    <DashboardFrame activeItem="protocols">
      {operator.simulation && <p className="map-demo-notice">Protocolo fictício para demonstração. Alterações e emissão de laudos não estão disponíveis nesta sessão.</p>}
      <ProtocolDetailDashboard
        canInspect={operator.permissionCodes.includes("vistoria.gerenciar")}
        canIssue={operator.permissionCodes.includes("documento.emitir")}
        canManage={operator.permissionCodes.includes("protocolo.gerenciar")}
        protocol={protocol}
        simulation={operator.simulation ?? false}
      />
    </DashboardFrame>
  );
}
