import { InstallAppButton } from "@/components/install-app-button";

const services = [
  {
    number: "01",
    title: "Alertas e orientações",
    description:
      "Avisos oficiais com instruções claras para ajudar você a se preparar e agir.",
  },
  {
    number: "02",
    title: "Mapa de riscos e abrigos",
    description:
      "Consulte áreas de atenção e informações dos abrigos em operação.",
  },
  {
    number: "03",
    title: "Relatar perda ou dano",
    description:
      "A Defesa Civil recebe relatos pelo canal oficial de WhatsApp.",
  },
  {
    number: "04",
    title: "Laudos e protocolos",
    description:
      "Solicite um laudo de moradia e acompanhe o andamento do pedido.",
  },
];

export default function CommunityHome() {
  return (
    <>
      <header className="site-header">
        <a aria-label="NEXUS — início" className="brand" href="#inicio">
          <span aria-hidden="true" className="brand-mark">N</span>
          <span className="brand-copy">
            <strong>NEXUS</strong>
            <span>Defesa Civil de Pelotas</span>
          </span>
        </a>
        <nav aria-label="Navegação principal" className="header-actions">
          <a className="header-link" href="#servicos">Serviços</a>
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
              Orientações e serviços para você se preparar, agir e se recuperar
              com segurança.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#servicos">
                Conheça os serviços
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
              <p className="eyebrow">Como podemos ajudar</p>
              <h2 id="services-title">Serviços para a comunidade</h2>
            </div>
            <p>
              Estamos preparando um único lugar para acessar as informações da
              Defesa Civil.
            </p>
          </div>
          <div className="service-list">
            {services.map((service) => (
              <article className="service-item" key={service.number}>
                <span aria-hidden="true" className="service-number">
                  {service.number}
                </span>
                <div>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                </div>
                <span className="service-status">Em preparação</span>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a aria-label="NEXUS — início" className="brand brand-footer" href="#inicio">
          <span aria-hidden="true" className="brand-mark">N</span>
          <span className="brand-copy">
            <strong>NEXUS</strong>
            <span>Defesa Civil de Pelotas</span>
          </span>
        </a>
        <p>Informação oficial. Cuidado para toda a comunidade.</p>
        <a href="tel:199">Emergência: 199</a>
      </footer>
    </>
  );
}
