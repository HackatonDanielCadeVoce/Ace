import { CommunityPortalClient } from "@/components/community/community-portal-client";
import { InstallAppButton } from "@/components/install-app-button";
import { getPublicCommunitySnapshot } from "@/lib/public-map";

export const dynamic = "force-dynamic";

export default async function CommunityHome() {
  const snapshot = await getPublicCommunitySnapshot();

  return (
    <>
      <header className="site-header">
        <a aria-label="Minuano — início" className="brand" href="#inicio">
          <span className="brand-copy">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Minuano"
              className="minuano-community-logo"
              height={32}
              src="/identity/minuano-logo-light.svg"
              width={158}
            />
            <span>Defesa Civil de Pelotas</span>
          </span>
        </a>
        <nav aria-label="Navegação principal" className="header-actions">
          <a className="header-link" href="#alertas">Alertas</a>
          <a className="header-link" href="#mapa">Mapa e abrigos</a>
          <a className="header-link" href="#laudo">Laudos</a>
          <a className="button button-emergency" href="tel:199">
            Ligar para 199
          </a>
        </nav>
      </header>

      <main id="inicio">
        <section aria-labelledby="welcome-title" className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Defesa Civil de Pelotas</p>
            <h1 id="welcome-title">
              Informação clara para cuidar de <span>toda a cidade.</span>
            </h1>
            <p className="hero-description">
              Alertas oficiais, abrigos abertos, mapa público de áreas de risco e solicitação de laudos em tempo real.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#laudo">
                Solicitar ou consultar laudo
                <span aria-hidden="true">↓</span>
              </a>
              <InstallAppButton />
            </div>
          </div>
          <aside aria-label="Contato de emergência" className="emergency-card">
            <span aria-hidden="true" className="emergency-icon">199</span>
            <div>
              <h2>Emergência?</h2>
              <p>Em caso de risco imediato, ligue para a Defesa Civil.</p>
              <a href="tel:199">Ligar para 199</a>
            </div>
          </aside>
        </section>

        <section aria-labelledby="services-title" className="services" id="servicos">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Serviços públicos em operação</p>
              <h2 id="services-title">Portal da comunidade</h2>
            </div>
            <p>
              Dados oficiais publicados pela Defesa Civil de Pelotas e atendimento direto ao cidadão.
            </p>
          </div>
          <CommunityPortalClient snapshot={snapshot} />
        </section>
      </main>

      <footer className="site-footer">
        <a aria-label="Minuano — início" className="brand brand-footer" href="#inicio">
          <span className="brand-copy">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Minuano"
              className="minuano-community-logo"
              height={28}
              src="/identity/minuano-logo-light.svg"
              width={138}
            />
            <span>Defesa Civil de Pelotas</span>
          </span>
        </a>
        <p>Informação oficial. Cuidado para toda a comunidade.</p>
        <a href="tel:199">Emergência: 199</a>
      </footer>
    </>
  );
}
