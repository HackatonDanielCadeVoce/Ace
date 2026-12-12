import type { ReactNode } from "react";

import { DashboardIcon } from "./icon";
import { DashboardButton } from "./ui";

interface DashboardHeaderProps {
  action?: ReactNode;
  description: string;
  title: string;
}

export function DashboardHeader({
  action,
  description,
  title,
}: DashboardHeaderProps) {
  return (
    <header className="dashboard-header">
      <div>
        <h1 id="dashboard-title">{title}</h1>
        <p>{description}</p>
      </div>
      {action ?? (
        <DashboardButton
          aria-label="Novo alerta, tela ainda em preparação"
          disabled
          title="A criação de alertas estará disponível em uma próxima etapa"
        >
          <DashboardIcon name="megaphone" size={19} />
          Novo alerta
        </DashboardButton>
      )}
    </header>
  );
}
