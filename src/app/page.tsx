import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardFrame } from "@/components/dashboard/frame";
import { IndividualProtocolsPanel } from "@/components/dashboard/individual-protocols-panel";
import { NaturalDisastersPanel } from "@/components/dashboard/natural-disasters-panel";
import { RecentReportsTable } from "@/components/dashboard/recent-reports-table";
import { SummaryMetrics } from "@/components/dashboard/summary-metrics";
import { getDashboardSummary } from "@/lib/dashboard-summary";
import { requireOperator } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const operator = await requireOperator("dashboard");
  const summary = await getDashboardSummary(operator);

  return (
    <DashboardFrame>
      <DashboardHeader
        description={
          summary.simulated
            ? "Sessão de simulação local · exibindo dados demonstrativos sem conexão operacional."
            : "Painel operacional · ocorrências, alertas, protocolos e entregas em tempo real."
        }
        title="Painel da Defesa Civil"
      />
      <SummaryMetrics
        ariaLabel={
          summary.simulated
            ? "Indicadores de demonstração"
            : "Indicadores operacionais"
        }
        metrics={summary.metrics}
      />
      <div className="dashboard-panels">
        <NaturalDisastersPanel
          activeAlert={summary.activeAlert}
          recovery={summary.recovery}
        />
        <IndividualProtocolsPanel
          protocols={summary.protocols}
          totalOpenCount={summary.totalOpenProtocols}
        />
      </div>
      <RecentReportsTable reports={summary.reports} />
    </DashboardFrame>
  );
}
