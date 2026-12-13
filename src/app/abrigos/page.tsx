import { DashboardFrame } from "@/components/dashboard/frame";
import { SheltersDashboard } from "@/components/dashboard/shelters/shelters-dashboard";
import { requireOperator } from "@/lib/operator-auth";
import { listSheltersOperations } from "@/lib/shelter-operations";

export const dynamic = "force-dynamic";

export default async function SheltersPage() {
  const operator = await requireOperator("shelters");
  const initialData = await listSheltersOperations(operator);

  return (
    <DashboardFrame activeItem="shelters">
      <SheltersDashboard initialData={initialData} />
    </DashboardFrame>
  );
}
