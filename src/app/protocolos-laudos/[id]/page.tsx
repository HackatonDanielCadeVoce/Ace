import { notFound } from "next/navigation";

import { DashboardFrame } from "@/components/dashboard/frame";
import { ProtocolDetailDashboard } from "@/components/dashboard/protocols/protocol-detail-dashboard";
import { getProtocolDetail } from "@/lib/protocols";
import { requireOperator } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

interface ProtocolDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProtocolDetailPage({
  params,
}: ProtocolDetailPageProps) {
  const [operator, { id }] = await Promise.all([
    requireOperator("protocols"),
    params,
  ]);
  const protocol = await getProtocolDetail(operator, id);

  if (!protocol) {
    notFound();
  }

  return (
    <DashboardFrame activeItem="protocols">
      <ProtocolDetailDashboard protocol={protocol} />
    </DashboardFrame>
  );
}
