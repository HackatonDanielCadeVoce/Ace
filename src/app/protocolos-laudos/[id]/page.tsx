import { notFound } from "next/navigation";

import { DashboardFrame } from "@/components/dashboard/frame";
import { ProtocolDetailDashboard } from "@/components/dashboard/protocols/protocol-detail-dashboard";
import { demoProtocolDetail } from "@/data/protocol-detail-demo";

interface ProtocolDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProtocolDetailPage({
  params,
}: ProtocolDetailPageProps) {
  const { id } = await params;

  if (id !== demoProtocolDetail.id) {
    notFound();
  }

  return (
    <DashboardFrame activeItem="protocols">
      <ProtocolDetailDashboard />
    </DashboardFrame>
  );
}
