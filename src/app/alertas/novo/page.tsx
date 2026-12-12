import { DashboardFrame } from "@/components/dashboard/frame";
import { AlertComposer } from "@/components/dashboard/alerts/alert-composer";

export default function NewAlertPage() {
  return (
    <DashboardFrame activeItem="alerts">
      <AlertComposer />
    </DashboardFrame>
  );
}
