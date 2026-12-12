import { DashboardFrame } from "@/components/dashboard/frame";
import { DeliveriesDashboard } from "@/components/dashboard/deliveries/deliveries-dashboard";

export default function ResourceDeliveriesPage() {
  return (
    <DashboardFrame activeItem="deliveries">
      <DeliveriesDashboard />
    </DashboardFrame>
  );
}
