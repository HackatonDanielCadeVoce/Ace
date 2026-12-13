import { DashboardFrame } from "@/components/dashboard/frame";
import { WhatsAppReportInbox } from "@/components/dashboard/reports/whatsapp-report-inbox";
import { requireOperator } from "@/lib/operator-auth";
import { listarRelatosWhatsApp } from "@/lib/whatsapp-ingestion";

export const dynamic = "force-dynamic";

export default async function WhatsAppReportsPage() {
  const operator = await requireOperator("reports");
  const data = await listarRelatosWhatsApp(operator);

  return (
    <DashboardFrame activeItem="reports">
      <WhatsAppReportInbox
        canManageDeliveries={operator.permissionCodes.includes("entrega.gerenciar")}
        canManageProtocols={operator.permissionCodes.includes("protocolo.gerenciar")}
        initialReports={data.reports}
        simulated={data.simulated}
      />
    </DashboardFrame>
  );
}
