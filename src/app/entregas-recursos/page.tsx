import { DashboardFrame } from "@/components/dashboard/frame";
import { DeliveriesDashboard } from "@/components/dashboard/deliveries/deliveries-dashboard";

interface ResourceDeliveriesPageProps {
  searchParams: Promise<{
    novaEntrega?: string | string[];
    abrigo?: string | string[];
    ocupacao?: string | string[];
    capacidade?: string | string[];
    excedente?: string | string[];
    insumos?: string | string[];
  }>;
}

export default async function ResourceDeliveriesPage({
  searchParams,
}: ResourceDeliveriesPageProps) {
  const params = await searchParams;
  const pick = (value: string | string[] | undefined) =>
    typeof value === "string" ? value : undefined;

  const initialDeliveryTarget = pick(params.novaEntrega);
  const shelterName = pick(params.abrigo);
  const shelterSupplyContext = shelterName
    ? {
        shelterName,
        occupied: pick(params.ocupacao),
        capacity: pick(params.capacidade),
        overflow: pick(params.excedente),
        supplies: pick(params.insumos),
      }
    : undefined;

  return (
    <DashboardFrame activeItem="deliveries">
      <DeliveriesDashboard
        initialDeliveryTarget={initialDeliveryTarget}
        shelterSupplyContext={shelterSupplyContext}
      />
    </DashboardFrame>
  );
}
