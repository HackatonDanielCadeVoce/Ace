import { DashboardFrame } from "@/components/dashboard/frame";
import { WhatsAppReportInbox } from "@/components/dashboard/reports/whatsapp-report-inbox";

export default function WhatsAppReportsPage() {
  return (
    <DashboardFrame activeItem="reports">
      <WhatsAppReportInbox />
    </DashboardFrame>
  );
}
