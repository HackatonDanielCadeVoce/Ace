import Link from "next/link";

import { DashboardIcon, type DashboardIconName } from "./icon";

export type DashboardNavigationItem =
  | "dashboard"
  | "map"
  | "alerts"
  | "reports"
  | "stock"
  | "deliveries"
  | "damage"
  | "protocols";

const sections: {
  label: string;
  items: {
    id: DashboardNavigationItem;
    label: string;
    icon: DashboardIconName;
    count?: string;
    href?: string;
  }[];
}[] = [
  {
    label: "Visão geral",
    items: [{ id: "dashboard", label: "Painel", icon: "dashboard", href: "/" }],
  },
  {
    label: "Desastres naturais",
    items: [
      { id: "map", label: "Mapa e previsão", icon: "map", href: "/mapa-previsao" },
      { id: "alerts", label: "Alertas", icon: "megaphone", href: "/alertas/novo" },
      {
        id: "reports",
        label: "Relatos do WhatsApp",
        icon: "message",
        count: "12",
        href: "/relatos-whatsapp",
      },
      {
        id: "deliveries",
        label: "Entregas de recursos",
        icon: "truck",
        href: "/entregas-recursos",
      },
      { id: "stock", label: "Estoque de materiais", icon: "layers", href: "/estoque" },
      {
        id: "damage",
        label: "Mapeamento de danos",
        icon: "layers",
        href: "/mapeamento-danos",
      },
    ],
  },
  {
    label: "Desastres individuais",
    items: [
      {
        id: "protocols",
        label: "Protocolos e laudos",
        icon: "file",
        count: "38",
        href: "/protocolos-laudos",
      },
    ],
  },
];

export function DashboardSidebar({
  activeItem = "dashboard",
}: {
  activeItem?: DashboardNavigationItem;
}) {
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
                  {item.href ? (
                    <Link
                      aria-current={item.id === activeItem ? "page" : undefined}
                      className={`dashboard-nav-item ${
                        item.id === activeItem ? "dashboard-nav-item-active" : ""
                      }`.trim()}
                      href={item.href}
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
