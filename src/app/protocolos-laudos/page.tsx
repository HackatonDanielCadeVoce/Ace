import { DashboardFrame } from "@/components/dashboard/frame";
import { ProtocolsDashboard } from "@/components/dashboard/protocols/protocols-dashboard";

export default function ProtocolsPage() {
  return (
    <DashboardFrame activeItem="protocols">
      <ProtocolsDashboard />
    </DashboardFrame>
  );
}
