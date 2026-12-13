import Link from "next/link";

import { signOut } from "@/auth";
import {
  canAccessArea,
  type InternalArea,
  type Operator,
} from "@/lib/operator-auth";

import { DashboardIcon, type DashboardIconName } from "./icon";

export type DashboardNavigationItem = InternalArea;

const sections: {
  label: string;
  items: {
    id: DashboardNavigationItem;
    label: string;
    icon: DashboardIconName;
    href?: string;
  }[];
}[] = [
  {
    label: "Administração",
    items: [{ id: "registries", label: "Cadastrar", icon: "plus", href: "/cadastros" }],
  },
  {
    label: "Visão geral",
    items: [{ id: "dashboard", label: "Painel", icon: "dashboard", href: "/" }],
  },
  {
    label: "Desastres naturais",
    items: [
      { id: "map", label: "Mapa e previsão", icon: "map", href: "/mapa-previsao" },
      { id: "alerts", label: "Alertas", icon: "megaphone", href: "/alertas/novo" },
      { id: "shelters", label: "Abrigos", icon: "house", href: "/abrigos" },
      {
        id: "reports",
        label: "Relatos do WhatsApp",
        icon: "message",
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
        href: "/protocolos-laudos",
      },
    ],
  },
];

export function DashboardSidebar({
  activeItem = "dashboard",
  operator,
}: {
  activeItem?: DashboardNavigationItem;
  operator: Operator;
}) {
  async function endSession() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <aside aria-label="Navegação do sistema" className="dashboard-sidebar">
      <Link aria-label="Minuano — painel" className="dashboard-brand" href="/">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt="Minuano"
          className="minuano-sidebar-logo"
          height={26}
          src="/identity/minuano-logo.svg"
          width={128}
        />
        <span>Defesa Civil de Pelotas</span>
      </Link>
      <nav aria-label="Menu do sistema" className="dashboard-nav">
        {sections.map((section) => {
          const visibleItems = section.items.filter((item) =>
            canAccessArea(operator, item.id),
          );
          if (visibleItems.length === 0) return null;

          return (
            <section className="dashboard-nav-section" key={section.label}>
              <h2>{section.label}</h2>
              <ul>
                {visibleItems.map((item) => (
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
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </nav>

      <div className="dashboard-profile">
        <span aria-hidden="true" className="dashboard-avatar">DC</span>
        <span>
          <strong>{operator.name}</strong>
          <span>{operator.profileNames.join(", ") || operator.organizationName}</span>
        </span>
        <Link className="community-link" href="/comunidade">
          Portal da comunidade
        </Link>
        <form action={endSession} className="dashboard-sign-out">
          <button type="submit">Encerrar sessão</button>
        </form>
      </div>
    </aside>
  );
}
