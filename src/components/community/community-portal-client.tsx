"use client";

import dynamic from "next/dynamic";
import { FormEvent, useId, useState } from "react";

import type { MapLayerId } from "@/components/dashboard/map/interactive-pelotas-map";
import type { PublicCommunitySnapshot } from "@/lib/public-map";
import type { EtapaPedidoMobile } from "@/lib/publico-db";

const InteractivePelotasMap = dynamic(
  () =>
    import("@/components/dashboard/map/interactive-pelotas-map").then(
      (mod) => mod.InteractivePelotasMap,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="community-map-placeholder" role="status">
        Carregando mapa interativo de Pelotas...
      </div>
    ),
  },
);

const LAYER_OPTIONS: { id: Exclude<MapLayerId, "simulation">; label: string }[] = [
  { id: "areas", label: "Áreas de risco" },
  { id: "shelters", label: "Abrigos abertos" },
  { id: "alerts", label: "Alertas ativos" },
];

const SITUATION_OPTIONS = [
  { value: "desabamento", label: "Risco de desabamento ou rachadura" },
  { value: "alagamento", label: "Alagamento ou inundação na moradia" },
  { value: "irregular", label: "Moradia em área irregular" },
  { value: "arvore", label: "Árvore em risco de queda" },
  { value: "outra", label: "Outra situação de risco" },
] as const;

const STAGE_LABELS: Record<EtapaPedidoMobile, string> = {
  recebido: "Pedido recebido",
  em_analise: "Em análise técnica",
  vistoria: "Vistoria na moradia",
  laudo_emitido: "Laudo emitido",
  concluido: "Concluído",
};

const LEVEL_LABELS: Record<string, string> = {
  extremo: "Extremo",
  severo: "Severo",
  atencao: "Atenção",
  informativo: "Informativo",
};

export function CommunityPortalClient({
  snapshot,
}: {
  snapshot: PublicCommunitySnapshot;
}) {
  const [activeLayer, setActiveLayer] =
    useState<Exclude<MapLayerId, "simulation">>("areas");

  // Consulta de protocolo
  const lookupInputId = useId();
  const [lookupProtocol, setLookupProtocol] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [lookupResult, setLookupResult] = useState<{
    protocolo: string;
    etapa: EtapaPedidoMobile;
    etapaDesde: string;
  } | null>(null);

  // Solicitação de laudo habitacional
  const cepId = useId();
  const streetId = useId();
  const neighborhoodId = useId();
  const nameId = useId();
  const cpfId = useId();
  const phoneId = useId();

  const [situacao, setSituacao] = useState("alagamento");
  const [cep, setCep] = useState("");
  const [cepHint, setCepHint] = useState("");
  const [logradouro, setLogradouro] = useState("");
  const [bairro, setBairro] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [telefone, setTelefone] = useState("");
  const [declaracao, setDeclaracao] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdProtocol, setCreatedProtocol] = useState<{
    protocolo: string;
    etapa: EtapaPedidoMobile;
    recebidoEm: string;
  } | null>(null);

  async function handleLookupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = lookupProtocol.trim().toUpperCase();
    if (!/^PRT-\d{4}-\d{1,8}$/.test(cleaned)) {
      setLookupError("Informe um protocolo válido no formato PRT-2026-0401.");
      setLookupResult(null);
      return;
    }
    setLookupLoading(true);
    setLookupError("");
    setLookupResult(null);
    try {
      const res = await fetch(
        `/api/publico/laudos?protocolos=${encodeURIComponent(cleaned)}`,
        { cache: "no-store" },
      );
      const data = (await res.json()) as Array<{
        protocolo: string;
        etapa: EtapaPedidoMobile;
        etapaDesde: string;
      }> & { error?: string };
      if (!res.ok) {
        setLookupError(data.error ?? "Não foi possível consultar o protocolo.");
        return;
      }
      if (!Array.isArray(data) || data.length === 0) {
        setLookupError("Protocolo não encontrado. Confira o número digitado.");
        return;
      }
      setLookupResult(data[0]);
    } catch {
      setLookupError("Falha de rede ao consultar o protocolo.");
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleCepBlur() {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setCepHint("Buscando CEP...");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (!res.ok) {
        setCepHint("");
        return;
      }
      const data = (await res.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) {
        setCepHint("CEP não localizado; preencha rua e bairro.");
        return;
      }
      if (data.logradouro && !logradouro.trim()) {
        setLogradouro(data.logradouro);
      }
      if (data.bairro && !bairro.trim()) {
        setBairro(data.bairro);
      }
      setCepHint(
        `CEP localizado: ${[data.logradouro, data.bairro, data.localidade].filter(Boolean).join(" · ")}`,
      );
    } catch {
      setCepHint("");
    }
  }

  async function handleLaudoSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!declaracao) {
      setSubmitError("Confirme a declaração de veracidade antes de enviar.");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    setCreatedProtocol(null);
    try {
      const res = await fetch("/api/publico/laudos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          situacao,
          endereco: {
            cep: cep.trim(),
            logradouro: logradouro.trim(),
            bairro: bairro.trim(),
            cidade: "Pelotas",
            uf: "RS",
          },
          responsavel: {
            nome: nome.trim(),
            cpf: cpf.trim(),
            telefone: telefone.trim(),
          },
        }),
      });
      const result = (await res.json()) as {
        protocolo?: string;
        etapa?: EtapaPedidoMobile;
        recebidoEm?: string;
        error?: string;
      };
      if (!res.ok || !result.protocolo) {
        setSubmitError(result.error ?? "Não foi possível registrar seu pedido.");
        return;
      }
      setCreatedProtocol({
        protocolo: result.protocolo,
        etapa: result.etapa ?? "recebido",
        recebidoEm: result.recebidoEm ?? new Date().toISOString(),
      });
      setLookupProtocol(result.protocolo);
    } catch {
      setSubmitError("Falha de rede ao enviar a solicitação de laudo.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="community-portal-sections">
      {/* 1. Alertas oficiais */}
      <section aria-labelledby="community-alerts-title" className="community-block" id="alertas">
        <div className="community-block-header">
          <div>
            <p className="eyebrow">01 · Antes e durante o evento</p>
            <h2 id="community-alerts-title">Alertas oficiais ativos</h2>
          </div>
          <p className="community-block-hint">
            SMS gratuito de prevenção: envie seu CEP para <strong>40199</strong>.
          </p>
        </div>

        {snapshot.alerts.length === 0 ? (
          <div className="community-empty-card" role="status">
            <strong>Sem alertas críticos publicados neste momento</strong>
            <p>
              A Defesa Civil de Pelotas segue monitorando o nível da Lagoa dos Patos e a previsão meteorológica.
            </p>
          </div>
        ) : (
          <div className="community-alert-grid">
            {snapshot.alerts.map((alert) => (
              <article
                className={`community-alert-card community-alert-card--${alert.nivel}`}
                key={alert.id}
              >
                <div className="community-alert-meta">
                  <span className="community-badge">
                    {LEVEL_LABELS[alert.nivel] ?? "Alerta"}
                  </span>
                  <span>{alert.fonte}</span>
                </div>
                <h3>{alert.titulo}</h3>
                <p>{alert.impacto}</p>
                <p className="community-alert-where">
                  <strong>Abrangência:</strong> {alert.onde} · {alert.quando}
                </p>
                <ul>
                  {alert.acoes.slice(0, 3).map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 2. Mapa público e abrigos abertos */}
      <section aria-labelledby="community-map-title" className="community-block" id="mapa">
        <div className="community-block-header">
          <div>
            <p className="eyebrow">02 · Mapa de riscos e proteção</p>
            <h2 id="community-map-title">Áreas de atenção e abrigos em operação</h2>
          </div>
          <div aria-label="Camadas públicas do mapa" className="community-layer-bar" role="group">
            {LAYER_OPTIONS.map((layer) => (
              <button
                aria-pressed={activeLayer === layer.id}
                className={`community-layer-btn ${activeLayer === layer.id ? "is-active" : ""}`.trim()}
                key={layer.id}
                onClick={() => setActiveLayer(layer.id)}
                type="button"
              >
                {layer.label}
              </button>
            ))}
          </div>
        </div>

        <div className="community-map-grid">
          <div className="community-map-frame">
            <InteractivePelotasMap
              activeLayer={activeLayer}
              areas={snapshot.mapAreas}
              shelters={snapshot.mapShelters}
              simulation={null}
            />
          </div>

          <div aria-labelledby="community-shelters-title" className="community-shelters-list" id="abrigos">
            <h3 id="community-shelters-title">
              Abrigos públicos ({snapshot.shelters.length})
            </h3>
            {snapshot.shelters.length === 0 ? (
              <p className="community-muted">
                Nenhum abrigo municipal ativo cadastrado no momento. Em emergência ligue 199.
              </p>
            ) : (
              <ul>
                {snapshot.shelters.map((shelter) => {
                  const pct =
                    shelter.capacidade > 0
                      ? Math.round((shelter.ocupadas / shelter.capacidade) * 100)
                      : 0;
                  return (
                    <li className="community-shelter-item" key={shelter.id}>
                      <strong>{shelter.nome}</strong>
                      <span>
                        {shelter.endereco} · {shelter.bairro}
                      </span>
                      <span className="community-shelter-cap">
                        Ocupação: {shelter.ocupadas}/{shelter.capacidade} vagas ({pct}%)
                      </span>
                      <span className="community-muted">{shelter.recursos}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 3. Relatar perdas pelo WhatsApp */}
      <section aria-labelledby="community-whatsapp-title" className="community-block" id="relatar">
        <div className="community-whatsapp-banner">
          <div>
            <p className="eyebrow">03 · Durante e depois do desastre</p>
            <h2 id="community-whatsapp-title">Relatar perdas ou danos pelo WhatsApp</h2>
            <p>
              Para registrar destelhamentos, alagamentos, pessoas com deficiência, idosos ou necessidade de lonas, telhas e cestas básicas, utilize o atendimento automatizado oficial da Defesa Civil de Pelotas.
            </p>
          </div>
          <div className="community-whatsapp-actions">
            <a className="button button-primary" href="tel:199">
              Ligar para 199 (Defesa Civil)
            </a>
            <a className="button button-outline" href="tel:193">
              Ligar para 193 (Bombeiros)
            </a>
          </div>
        </div>
      </section>

      {/* 4. Laudos e acompanhamento de protocolo */}
      <section aria-labelledby="community-laudo-title" className="community-block" id="laudo">
        <div className="community-block-header">
          <div>
            <p className="eyebrow">04 · Moradia e programas habitacionais</p>
            <h2 id="community-laudo-title">Laudos técnicos e protocolos</h2>
          </div>
        </div>

        <div className="community-laudo-grid">
          {/* Consulta de andamento */}
          <div className="community-card">
            <h3>Consultar andamento do protocolo</h3>
            <p className="community-muted">
              Digite o número gerado no app ou neste portal (ex.: <code>PRT-2026-0402</code>).
            </p>
            <search>
              <form className="community-form" onSubmit={handleLookupSubmit}>
                <div className="community-field">
                  <label htmlFor={lookupInputId}>Número do protocolo</label>
                  <input
                    id={lookupInputId}
                    name="protocolo"
                    onChange={(e) => setLookupProtocol(e.currentTarget.value)}
                    placeholder="PRT-2026-0402"
                    required
                    type="text"
                    value={lookupProtocol}
                  />
                </div>
                <button
                  className="button button-primary"
                  disabled={lookupLoading}
                  type="submit"
                >
                  {lookupLoading ? "Consultando..." : "Consultar protocolo"}
                </button>
              </form>
            </search>

            {lookupError && (
              <p className="community-feedback-error" role="alert">
                {lookupError}
              </p>
            )}
            {lookupResult && (
              <div className="community-feedback-success" role="status">
                <strong>{lookupResult.protocolo}</strong>
                <span>Etapa atual: {STAGE_LABELS[lookupResult.etapa]}</span>
                <span>
                  Atualizado em:{" "}
                  {new Date(lookupResult.etapaDesde).toLocaleString("pt-BR")}
                </span>
              </div>
            )}
          </div>

          {/* Solicitação de laudo habitacional */}
          <div className="community-card">
            <h3>Solicitar laudo técnico de moradia</h3>
            <p className="community-muted">
              Se você mora em área de risco ou irregular e precisa de laudo para programa habitacional, envie seus dados diretamente à Defesa Civil.
            </p>
            <form className="community-form" onSubmit={handleLaudoSubmit}>
              <fieldset className="community-fieldset">
                <legend>Situação da moradia</legend>
                <div className="community-radio-list">
                  {SITUATION_OPTIONS.map((option) => (
                    <label className="community-radio" key={option.value}>
                      <input
                        checked={situacao === option.value}
                        name="situacao"
                        onChange={() => setSituacao(option.value)}
                        type="radio"
                        value={option.value}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="community-form-row">
                <div className="community-field">
                  <label htmlFor={cepId}>CEP</label>
                  <input
                    autoComplete="postal-code"
                    id={cepId}
                    inputMode="numeric"
                    maxLength={9}
                    name="cep"
                    onBlur={handleCepBlur}
                    onChange={(e) => setCep(e.currentTarget.value)}
                    placeholder="96015-560"
                    type="text"
                    value={cep}
                  />
                  {cepHint && <span className="community-field-hint">{cepHint}</span>}
                </div>
                <div className="community-field">
                  <label htmlFor={neighborhoodId}>Bairro</label>
                  <input
                    id={neighborhoodId}
                    maxLength={120}
                    name="bairro"
                    onChange={(e) => setBairro(e.currentTarget.value)}
                    placeholder="Ex.: Centro"
                    required
                    type="text"
                    value={bairro}
                  />
                </div>
              </div>

              <div className="community-field">
                <label htmlFor={streetId}>Rua e número</label>
                <input
                  autoComplete="street-address"
                  id={streetId}
                  maxLength={180}
                  name="logradouro"
                  onChange={(e) => setLogradouro(e.currentTarget.value)}
                  placeholder="Rua Gonçalves Chaves, 512"
                  required
                  type="text"
                  value={logradouro}
                />
              </div>

              <div className="community-field">
                <label htmlFor={nameId}>Nome completo</label>
                <input
                  autoComplete="name"
                  id={nameId}
                  maxLength={120}
                  name="nome"
                  onChange={(e) => setNome(e.currentTarget.value)}
                  required
                  type="text"
                  value={nome}
                />
              </div>

              <div className="community-form-row">
                <div className="community-field">
                  <label htmlFor={cpfId}>CPF</label>
                  <input
                    id={cpfId}
                    inputMode="numeric"
                    maxLength={14}
                    name="cpf"
                    onChange={(e) => setCpf(e.currentTarget.value)}
                    placeholder="000.000.000-00"
                    required
                    type="text"
                    value={cpf}
                  />
                </div>
                <div className="community-field">
                  <label htmlFor={phoneId}>Telefone com WhatsApp</label>
                  <input
                    autoComplete="tel-national"
                    id={phoneId}
                    inputMode="tel"
                    maxLength={16}
                    name="telefone"
                    onChange={(e) => setTelefone(e.currentTarget.value)}
                    placeholder="(53) 99999-8888"
                    required
                    type="tel"
                    value={telefone}
                  />
                </div>
              </div>

              <label className="community-checkbox">
                <input
                  checked={declaracao}
                  name="declaracao"
                  onChange={(e) => setDeclaracao(e.currentTarget.checked)}
                  type="checkbox"
                />
                <span>
                  Declaro que as informações são verdadeiras e autorizo contato pelo WhatsApp informado.
                </span>
              </label>

              {submitError && (
                <p className="community-feedback-error" role="alert">
                  {submitError}
                </p>
              )}
              {createdProtocol && (
                <div className="community-feedback-success" role="status">
                  <strong>Pedido registrado: {createdProtocol.protocolo}</strong>
                  <span>Guarde este número para acompanhar sua vistoria acima.</span>
                </div>
              )}

              <button
                className="button button-primary"
                disabled={submitting}
                type="submit"
              >
                {submitting ? "Enviando..." : "Enviar solicitação de laudo"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
