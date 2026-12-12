import type { ReactNode } from "react";

import {
  DashboardSidebar,
  type DashboardNavigationItem,
} from "./sidebar";

interface DashboardFrameProps {
  activeItem?: DashboardNavigationItem;
  children: ReactNode;
}

export function DashboardFrame({
  activeItem = "dashboard",
  children,
}: DashboardFrameProps) {
  return (
    <div className="dashboard-layout">
      <DashboardSidebar activeItem={activeItem} />
      <main aria-labelledby="dashboard-title" className="dashboard-main">
        <div className="dashboard-content">{children}</div>
      </main>
    </div>
  );
}
