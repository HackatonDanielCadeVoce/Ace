import { DashboardFrame } from "@/components/dashboard/frame";
import { DeliveriesDashboard } from "@/components/dashboard/deliveries/deliveries-dashboard";

interface ResourceDeliveriesPageProps {
  searchParams: Promise<{ novaEntrega?: string | string[] }>;
}

export default async function ResourceDeliveriesPage({
  searchParams,
}: ResourceDeliveriesPageProps) {
  const params = await searchParams;
  const initialDeliveryTarget =
    typeof params.novaEntrega === "string" ? params.novaEntrega : undefined;

  return (
    <DashboardFrame activeItem="deliveries">
      <DeliveriesDashboard initialDeliveryTarget={initialDeliveryTarget} />
    </DashboardFrame>
  );
}
