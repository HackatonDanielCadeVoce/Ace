import { DashboardFrame } from "@/components/dashboard/frame";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { StockDashboard } from "@/components/dashboard/stock-dashboard";
export default function StockPage() {
  return <DashboardFrame activeItem="stock"><DashboardHeader title="Estoque de materiais" description="Cadastro, entradas e entregas" showDefaultAction={false} /><StockDashboard /></DashboardFrame>;
}
