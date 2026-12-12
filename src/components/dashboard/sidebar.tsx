import Link from "next/link";

import { DashboardIcon, type DashboardIconName } from "./icon";

const sections: {
  label: string;
  items: {
    label: string;
    icon: DashboardIconName;
    count?: string;
    active?: boolean;
  }[];
}[] = [
  {
    label: "Visão geral",
    items: [{ label: "Painel", icon: "dashboard", active: true }],
  },
  {
    label: "Desastres naturais",
    items: [
      { label: "Mapa e previsão", icon: "map" },
      { label: "Alertas", icon: "megaphone" },
      { label: "Relatos do WhatsApp", icon: "message", count: "12" },
      { label: "Entregas de recursos", icon: "truck" },
      { label: "Mapeamento de danos", icon: "layers" },
    ],
  },
  {
    label: "Desastres individuais",
    items: [{ label: "Protocolos e laudos", icon: "file", count: "38" }],
  },
];

export function DashboardSidebar() {
  return (
    <aside aria-label="Navegação do sistema" className="dashboard-sidebar">
      <Link aria-label="NEXO — painel" className="dashboard-brand" href="/">
        <strong>NEXO</strong>
        <span>Defesa Civil de Pelotas</span>
      </Link>

      <nav aria-label="Menu do sistema" className="dashboard-nav">
        {sections.map((section) => (
          <section className="dashboard-nav-section" key={section.label}>
            <h2>{section.label}</h2>
            <ul>
              {section.items.map((item) => (
                <li key={item.label}>
                  {item.active ? (
                    <Link
                      aria-current="page"
                      className="dashboard-nav-item dashboard-nav-item-active"
                      href="/"
                    >
                      <DashboardIcon name={item.icon} size={20} />
                      <span>{item.label}</span>
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      className="dashboard-nav-item dashboard-nav-item-disabled"
                      title="Esta tela ainda está em preparação"
                    >
                      <DashboardIcon name={item.icon} size={20} />
                      <span>{item.label}</span>
                      <span className="sr-only">, tela ainda em preparação</span>
                      {item.count && (
                        <span className="dashboard-nav-count">{item.count}</span>
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>

      <div className="dashboard-profile">
        <span aria-hidden="true" className="dashboard-avatar">DC</span>
        <span>
          <strong>Coordenação</strong>
          <span>Perfil demonstrativo</span>
        </span>
        <Link className="community-link" href="/comunidade">
          Portal da comunidade
        </Link>
      </div>
    </aside>
  );
}
