import "./dashboard.css";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { IndividualProtocolsPanel } from "@/components/dashboard/individual-protocols-panel";
import { NaturalDisastersPanel } from "@/components/dashboard/natural-disasters-panel";
import { RecentReportsTable } from "@/components/dashboard/recent-reports-table";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { SummaryMetrics } from "@/components/dashboard/summary-metrics";
import { dashboardDemo } from "@/data/dashboard-demo";

export default function Home() {
  return (
    <div className="dashboard-layout">
      <DashboardSidebar />
      <main aria-labelledby="dashboard-title" className="dashboard-main">
        <div className="dashboard-content">
          <DashboardHeader />
          <SummaryMetrics metrics={dashboardDemo.metrics} />
          <div className="dashboard-panels">
            <NaturalDisastersPanel
              activeAlert={dashboardDemo.activeAlert}
              recovery={dashboardDemo.recovery}
            />
            <IndividualProtocolsPanel protocols={dashboardDemo.protocols} />
          </div>
          <RecentReportsTable reports={dashboardDemo.reports} />
        </div>
      </main>
    </div>
  );
}
