import { DashboardFrame } from "@/components/dashboard/frame";
import { WhatsAppReportInbox } from "@/components/dashboard/reports/whatsapp-report-inbox";
import { hasAnyPermission, requireOperator } from "@/lib/operator-auth";
import {
  listarMateriaisAtivosParaRelatos,
  listarRelatosWhatsApp,
} from "@/lib/whatsapp-ingestion";

export const dynamic = "force-dynamic";

export default async function WhatsAppReportsPage() {
  const operator = await requireOperator("reports");
  const data = await listarRelatosWhatsApp(operator);
  const materials = await listarMateriaisAtivosParaRelatos(operator);

  const capabilities = {
    canViewFullData: hasAnyPermission(operator, [
      "pessoa.documento.ler",
      "pessoa.contato.ler",
      "ocorrencia.escrever",
      "protocolo.gerenciar",
    ]),
    canCreateDelivery: operator.permissionCodes.includes("entrega.gerenciar"),
    canOpenProtocol: operator.permissionCodes.includes("protocolo.gerenciar"),
  };

  return (
    <DashboardFrame activeItem="reports">
      <WhatsAppReportInbox
        capabilities={capabilities}
        initialReports={data.reports}
        materials={materials}
        simulated={data.simulated}
      />
    </DashboardFrame>
  );
}
