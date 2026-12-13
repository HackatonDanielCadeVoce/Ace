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
      <DashboardSidebar activeItem={activeItem} operator={operator} />
      <main aria-labelledby="dashboard-title" className="dashboard-main">
        <div className="dashboard-content">{children}</div>
      </main>
    </div>
  );
}
