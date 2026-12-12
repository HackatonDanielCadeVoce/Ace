import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardFrame } from "@/components/dashboard/frame";
import { IndividualProtocolsPanel } from "@/components/dashboard/individual-protocols-panel";
import { NaturalDisastersPanel } from "@/components/dashboard/natural-disasters-panel";
import { RecentReportsTable } from "@/components/dashboard/recent-reports-table";
import { SummaryMetrics } from "@/components/dashboard/summary-metrics";
import { dashboardDemo } from "@/data/dashboard-demo";

export default function Home() {
  return (
    <DashboardFrame>
      <DashboardHeader
        description="Dados fictícios para demonstração. WhatsApp, CadÚnico e protocolos ainda não estão conectados."
        title="Painel da Defesa Civil"
      />
      <SummaryMetrics metrics={dashboardDemo.metrics} />
      <div className="dashboard-panels">
        <NaturalDisastersPanel
          activeAlert={dashboardDemo.activeAlert}
          recovery={dashboardDemo.recovery}
        />
        <IndividualProtocolsPanel protocols={dashboardDemo.protocols} />
      </div>
      <RecentReportsTable reports={dashboardDemo.reports} />
    </DashboardFrame>
  );
}
