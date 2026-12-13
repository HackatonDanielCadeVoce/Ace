import { DashboardFrame } from "@/components/dashboard/frame";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { RegistryDashboard } from "@/components/dashboard/registry-dashboard";
import { isRegistryKind, registryDefinition } from "@/lib/registry-definitions";
import { registries, type RegistryKind } from "@/lib/registry-definitions";
import Link from "next/link";
export default async function RegistriesPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  if (!tipo || !isRegistryKind(tipo)) return <DashboardFrame activeItem="registries"><DashboardHeader title="Cadastrar" description="Escolha o cadastro que deseja incluir ou atualizar." showDefaultAction={false} /><div className="registry-cards">{(Object.keys(registries) as RegistryKind[]).map(kind => <Link className="registry-panel registry-choice" key={kind} href={`/cadastros?tipo=${kind}`}><h2>{registries[kind].label}</h2><p>{registries[kind].description}</p><strong>Abrir cadastro →</strong></Link>)}</div></DashboardFrame>;
  const kind = tipo;
  const definition = registryDefinition(kind);
  return <DashboardFrame activeItem="registries"><DashboardHeader title={definition.label} description={definition.description} showDefaultAction={false} /><p><Link href="/cadastros">← Todos os cadastros</Link></p><RegistryDashboard key={kind} kind={kind} /></DashboardFrame>;
}
