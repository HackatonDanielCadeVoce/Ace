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
      <header className="municipal-masthead" aria-label="Identidade do sistema">
        <div className="municipal-masthead-title">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Minuano"
            className="minuano-masthead-logo"
            height={30}
            src="/identity/minuano-logo.svg"
            width={148}
          />
          <span>Defesa Civil de Pelotas</span>
        </div>
      </header>
      <DashboardSidebar activeItem={activeItem} operator={operator} />
      <main aria-labelledby="dashboard-title" className="dashboard-main">
        <div className="dashboard-content">{children}</div>
      </main>
    </div>
  );
}
