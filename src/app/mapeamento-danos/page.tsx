import { DashboardFrame } from "@/components/dashboard/frame";
import { DamageDashboard } from "@/components/dashboard/damage/damage-dashboard";

export default function DamageMappingPage() {
  return (
    <DashboardFrame activeItem="damage">
      <DamageDashboard />
    </DashboardFrame>
  );
}
