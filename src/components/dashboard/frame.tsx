import type { ReactNode } from "react";

import {
  DashboardSidebar,
  type DashboardNavigationItem,
} from "./sidebar";
import { requireOperator } from "@/lib/operator-auth";

interface DashboardFrameProps {
  activeItem?: DashboardNavigationItem;
  children: ReactNode;
}

export async function DashboardFrame({
  activeItem = "dashboard",
  children,
}: DashboardFrameProps) {
  const operator = await requireOperator(activeItem);

  return (
    <div className="dashboard-layout">
      <header className="municipal-masthead" aria-label="Identidade do município">
        {/* Marca institucional mantida localmente para funcionar sem CDN. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/identity/pelotas.svg" alt="Governo de Pelotas" width={168} height={52} />
        <div className="municipal-masthead-title">
          <strong>NEXO</strong>
          <span>Defesa Civil de Pelotas</span>
        </div>
        <div className="municipal-motif" aria-hidden="true"><i /><i /><i /><i /></div>
      </header>
      <DashboardSidebar activeItem={activeItem} operator={operator} />
      <main aria-labelledby="dashboard-title" className="dashboard-main">
        <div className="dashboard-content">{children}</div>
      </main>
    </div>
  );
}
