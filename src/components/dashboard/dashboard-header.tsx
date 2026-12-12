import { DashboardIcon } from "./icon";
import { DashboardButton } from "./ui";

export function DashboardHeader() {
  return (
    <header className="dashboard-header">
      <div>
        <h1 id="dashboard-title">Painel da Defesa Civil</h1>
        <p>
          Dados fictícios para demonstração. WhatsApp, CadÚnico e protocolos
          ainda não estão conectados.
        </p>
      </div>
      <DashboardButton
        aria-label="Novo alerta, tela ainda em preparação"
        disabled
        title="A criação de alertas estará disponível em uma próxima etapa"
      >
        <DashboardIcon name="megaphone" size={19} />
        Novo alerta
      </DashboardButton>
    </header>
  );
}
