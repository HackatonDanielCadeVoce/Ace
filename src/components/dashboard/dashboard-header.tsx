import type { ReactNode } from "react";

import { DashboardIcon } from "./icon";
import { DashboardLink } from "./ui";

interface DashboardHeaderProps {
  action?: ReactNode;
  description: string;
  showDefaultAction?: boolean;
  title: string;
}

export function DashboardHeader({
  action,
  description,
  showDefaultAction = true,
  title,
}: DashboardHeaderProps) {
  return (
    <header className="dashboard-header">
      <div>
        <h1 id="dashboard-title">{title}</h1>
        <p>{description}</p>
      </div>
      {action ??
        (showDefaultAction ? (
          <DashboardLink href="/alertas/novo">
            <DashboardIcon name="megaphone" size={19} />
            Novo alerta
          </DashboardLink>
        ) : null)}
    </header>
  );
}
