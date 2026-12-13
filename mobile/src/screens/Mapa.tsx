import {
  CircleAlert,
  CloudOff,
  Compass,
  House,
  Layers,
  LocateFixed,
  Navigation,
  RefreshCw,
  ShieldAlert,
  TriangleAlert,
  Waves,
  Wifi,
  Wind,
  X,
} from 'lucide-preact';
import type { FunctionComponent } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { gravar, useOnline, useSalvo } from '../armazenamento';
import { avisar } from '../components/Avisos';
import { CabecalhoSimples, NavInferior } from '../components/Estrutura';
import { POSICAO_PADRAO } from '../config';
import { atualizarMapa, atualizarPrevisao, origemDoMapa, useAbrigos, useMapa, usePrevisao } from '../dados';
import { FotoAbrigo, Lotacao, ocupacao } from '../components/AbrigoInfo';
import { useLocalClima } from '../lib/clima';
import type { LenteMapa } from '../dados/mapaPelotas';
import {
  classificarVento,
  formatarVento,
  rosaDosVentos,
  salvarUnidadesClima,
  useUnidadesClima,
  ventoEmpurraLagoa,
} from '../lib/clima';
import { diaHora, distancia, hora, kmEntre } from '../lib/formato';
import { obterLocalizacao, type Posicao } from '../lib/localizacao';
import { href, navegar, type Rota } from '../rotas';
import type { UnidadeVento } from '../tipos';
import type { BaseMapa, FiltroRisco, Modo, SelecaoRisco } from './MapaLeaflet';
import { PadroesMapa } from './PadroesMapa';

type PropsMapa = Parameters<typeof import('./MapaLeaflet').MapaLeaflet>[0];

const MODOS: { id: Modo; rotulo: string; Icone: typeof House }[] = [
  { id: 'setores', rotulo: 'Áreas de risco', Icone: Layers },
  { id: 'abrigos', rotulo: 'Abrigos', Icone: House },
  { id: 'ventos', rotulo: 'Vento', Icone: Wind },
];

const UNIDADES_VENTO: { id: UnidadeVento; rotulo: string; desc: string }[] = [
  { id: 'kmh', rotulo: 'km/h', desc: 'Quilômetros por hora' },
  { id: 'ms', rotulo: 'm/s', desc: 'Metros por segundo' },
  { id: 'mph', rotulo: 'mph', desc: 'Milhas por hora' },
];

const VALIDADE_VENTO_MS = 30 * 60 * 1000;
const VALIDADE_ABRIGO_MS = 2 * 60 * 60 * 1000;

function formatarHoraCurta(iso: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (m) return `${m[1]}h`;
  return hora(iso);
}

/** A03 · Mapa. Cada modo troca a camada do mapa e os cartões acessíveis abaixo dele. */
export function Mapa({ rota }: { rota: Rota }) {
  const abrigos = useAbrigos();
  const mapa = useMapa();
  const climaLocal = usePrevisao();
  const online = useOnline();
  const unidades = useUnidadesClima();
  const posicao = useSalvo<Posicao>('posicao', POSICAO_PADRAO);
  const selecionado = rota.params.get('abrigo') ?? undefined;
  const modoUrl = rota.params.get('modo') as Modo | null;
  const modo = modoUrl && MODOS.some((m) => m.id === modoUrl) ? modoUrl : selecionado ? 'abrigos' : 'setores';

  const [base, setBase] = useState<BaseMapa>('osm');
  const [lente, setLente] = useState<LenteMapa>('risco');
  const [filtroRisco, setFiltroRisco] = useState<FiltroRisco>('todos');
  const [selecao, setSelecao] = useState<SelecaoRisco | undefined>();
  const [referencia, setReferencia] = useState<typeof import('../dados/mapaPelotas')>();
  const [erroReferencia, setErroReferencia] = useState(false);
  const [MapaLeaflet, setMapaLeaflet] = useState<FunctionComponent<PropsMapa> | null>(null);
  const [erroMapa, setErroMapa] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [atualizandoVento, setAtualizandoVento] = useState(false);
  const [agoraMs, setAgoraMs] = useState(() => Date.now());

  useEffect(() => {
    setAgoraMs(Date.now());
  }, [modo, online, selecionado, climaLocal.dados.atualizadoEm, abrigos.salvoEm]);

  useEffect(() => {
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === 'visible') {
        setAgoraMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', aoMudarVisibilidade);

    let timer: number | undefined;
    const agora = Date.now();
    const marcos: number[] = [];

    if (modo === 'ventos' && climaLocal.dados.fonte === 'open-meteo') {
      const atualizadoMs = Date.parse(climaLocal.dados.atualizadoEm);
      if (Number.isFinite(atualizadoMs)) {
        marcos.push(atualizadoMs + VALIDADE_VENTO_MS + 100);
      }
      for (const h of climaLocal.dados.proximasHorasVento ?? []) {
        const ms = Date.parse(h.em);
        if (Number.isFinite(ms)) {
          marcos.push(ms + VALIDADE_VENTO_MS + 100);
        }
      }
    } else if (modo === 'abrigos') {
      for (const a of abrigos.dados) {
        const ms = Date.parse(a.ocupacaoAtualizadaEm);
        if (Number.isFinite(ms)) {
          marcos.push(ms + VALIDADE_ABRIGO_MS + 100);
        }
      }
    }

    const futuros = marcos.filter((m) => m > agora);
    if (futuros.length > 0) {
      const proximo = Math.min(...futuros);
      const espera = Math.max(100, Math.min(proximo - agora, 60_000));
      timer = window.setTimeout(() => setAgoraMs(Date.now()), espera);
    }

    return () => {
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [
    modo,
    abrigos.dados,
    climaLocal.dados.fonte,
    climaLocal.dados.atualizadoEm,
    climaLocal.dados.proximasHorasVento,
    agoraMs,
  ]);

  useEffect(() => {
    import('./MapaLeaflet').then((m) => setMapaLeaflet(() => m.MapaLeaflet)).catch(() => setErroMapa(true));
    import('../dados/mapaPelotas').then(setReferencia).catch(() => setErroReferencia(true));
  }, []);

  const trocarModo = (m: Modo) => navegar(m === 'setores' ? '/mapa' : `/mapa?modo=${m}`, true);

  const selecionarArea = useCallback((id: string, tipo: 'setor' | 'area' = 'setor') => {
    setSelecao({ id, tipo });
  }, []);

  const focarElemento = useCallback((id: string) => {
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ block: 'nearest' });
      el?.focus({ preventScroll: true });
    });
  }, []);

  function mostrarSetor(id: string) {
    selecionarArea(id, 'setor');
    focarElemento('dossie-setor-titulo');
  }

  function mostrarAreaPublicada(id: string) {
    selecionarArea(id, 'area');
    focarElemento('dossie-area-titulo');
  }

  const selecionarNoMapa = useCallback((id: string, tipo: 'setor' | 'area' = 'setor') => {
    selecionarArea(id, tipo);
    focarElemento(tipo === 'area' ? 'dossie-area-titulo' : 'dossie-setor-titulo');
  }, [selecionarArea, focarElemento]);

  function limparSetor() {
    setSelecao(undefined);
    focarElemento('mapa-pelotas');
  }

  function trocarFiltroRisco(novo: FiltroRisco) {
    setFiltroRisco(novo);
    if (selecao?.tipo !== 'area' && selecao?.id && referencia) {
      const item = referencia.setoresPelotas.find((s) => s.id === selecao.id);
      const visivel =
        novo === 'todos' ||
        (novo === 'muito_alto' && item?.risk_level === 'Muito alto') ||
        (novo === 'alto' && item?.risk_level === 'Alto');
      if (!visivel) setSelecao(undefined);
    }
  }

  const selecionarAbrigo = (id: string) => {
    navegar(`/mapa?abrigo=${id}`, true);
    setTimeout(() => {
      const el = document.getElementById(`abrigo-${id}`);
      el?.scrollIntoView({ block: 'nearest' });
      el?.focus();
    }, 50);
  };

  async function usarLocalizacao() {
    setBuscando(true);
    try {
      const p = await obterLocalizacao();
      gravar('posicao', p);
      avisar('Localização atualizada. As distâncias agora são a partir de onde você está.');
    } catch (e) {
      avisar((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  async function atualizarClimaMapa() {
    setAtualizandoVento(true);
    void atualizarMapa();
    const ok = await atualizarPrevisao();
    setAtualizandoVento(false);
    if (!ok) avisar('Não foi possível consultar o vento agora.');
  }

  const listaAbrigos = abrigos.dados
    .map((a) => ({ a, km: posicao.real ? kmEntre(posicao, a) : 0 }))
    .sort((x, y) => x.km - y.km);

  const setoresTodos = referencia?.setoresPelotas ?? [];
  const resumoSgb = referencia?.resumoSetoresPelotas;
  const setoresFiltrados = setoresTodos.filter((s) => {
    if (filtroRisco === 'muito_alto') return s.risk_level === 'Muito alto';
    if (filtroRisco === 'alto') return s.risk_level === 'Alto';
    return true;
  });

  const setorAtivo =
    selecao?.tipo !== 'area' ? setoresFiltrados.find((setor) => setor.id === selecao?.id) : undefined;
  const areaPublicadaAtiva =
    selecao?.tipo === 'area' ? mapa.dados.alagamento.find((a) => a.id === selecao?.id) : undefined;

  const abrigoDoSetor = setorAtivo
    ? (() => {
        const candidatos = abrigos.dados
          .map((a) => ({
            a,
            km: kmEntre({ lat: setorAtivo.centroid[0], lng: setorAtivo.centroid[1] }, a),
            livres: Math.max(0, a.capacidade - a.ocupadas),
          }))
          .sort((x, y) => x.km - y.km);
        return candidatos.find((c) => (ocupacao(c.a, agoraMs)?.livres ?? 0) > 0);
      })()
    : undefined;

  const local = useLocalClima();
  const fonte = climaLocal.dados;
  const semVento = fonte.fonte !== 'open-meteo' || !fonte.atual ||
    fonte.local?.lat !== local.lat || fonte.local?.lng !== local.lng;
  const ventoKmh = Math.round(fonte.atual?.ventoKmh ?? 0);
  const rajadaKmh = Math.round(fonte.atual?.rajadaKmh ?? 0);
  const direcaoGraus = semVento ? undefined : fonte.atual?.direcaoVentoGraus;
  const atualizadoVentoMs = Date.parse(climaLocal.dados.atualizadoEm);
  const frescoVento =
    !semVento && Number.isFinite(atualizadoVentoMs) && Math.abs(agoraMs - atualizadoVentoMs) <= VALIDADE_VENTO_MS;
  const aoVivoVento = frescoVento && online;
  const desatualizadoVento = !semVento && !aoVivoVento;

  const rosa = direcaoGraus !== undefined ? rosaDosVentos(direcaoGraus) : null;
  const classifVento = classificarVento(ventoKmh, rajadaKmh);
  const impactoLagoa =
    aoVivoVento && Math.abs(local.lat + 31.76) < .15 && Math.abs(local.lng + 52.32) < .2 && direcaoGraus !== undefined && ventoEmpurraLagoa(direcaoGraus, rajadaKmh);

  const agoraLimiteMs = agoraMs - VALIDADE_VENTO_MS;
  const horasVento = (climaLocal.dados.proximasHorasVento ?? []).filter((h) => {
        const ms = Date.parse(h.em);
        return Number.isFinite(ms) && ms >= agoraLimiteMs;
      });
  const picoRajadaHoras = horasVento.reduce((max, h) => Math.max(max, h.rajadaKmh), 0);

  const ventoFmt = formatarVento(ventoKmh, unidades.vento);
  const rajadaFmt = formatarVento(rajadaKmh, unidades.vento);

  const anuncioSetor = setorAtivo
    ? `Área selecionada: ${setorAtivo.short_name}, risco ${setorAtivo.risk_level.toLocaleLowerCase('pt-BR')}, lâmina típica de ${setorAtivo.typical_depth_cm} centímetros, ${setorAtivo.people_estimated.toLocaleString('pt-BR')} pessoas estimadas.`
    : areaPublicadaAtiva
      ? `Área selecionada: ${areaPublicadaAtiva.nome}, risco ${areaPublicadaAtiva.risco}.`
      : '';

  const origemMapa = origemDoMapa(mapa.dados);
  const mapaEhApi = origemMapa === 'api';
  const mapaEhExemplo = origemMapa === 'exemplo';
  const temFaixaVento = mapa.dados.ventos.contorno.length >= 3;
  const metaMapa = modo === 'setores' ? 'Pelotas · SGB' : modo === 'ventos' ? local.nome : 'Pelotas, RS';

  return (
    <div class="tela tela--cinza">
      <CabecalhoSimples titulo="Mapa" meta={metaMapa} />
      <PadroesMapa />

      <main id="conteudo">
        <div class="camadas" role="group" aria-label="Camadas do mapa">
          {MODOS.map(({ id, rotulo, Icone }) => (
            <button key={id} type="button" class="camada" aria-pressed={modo === id} onClick={() => trocarModo(id)}>
              <Icone size={20} aria-hidden="true" />
              <span>{rotulo}</span>
            </button>
          ))}
        </div>

        <div class="mapa-painel">
          <details class="mapa-ajustes">
            <summary><Layers size={16} aria-hidden="true" /> Opções do mapa</summary>
            <div class="mapa-opcoes">
              {modo === 'setores' && (
                <label>
                  O que ver no mapa
                  <select value={lente} onChange={(e) => setLente(e.currentTarget.value as LenteMapa)}>
                    <option value="risco">Risco de inundação</option>
                    <option value="recorrencia">Histórico de ocorrências</option>
                    <option value="populacao">Pessoas na área</option>
                  </select>
                </label>
              )}
              <label>
                Tipo de mapa
                <select value={base} onChange={(e) => setBase(e.currentTarget.value as BaseMapa)}>
                  <option value="osm">Ruas</option>
                  <option value="osm-escuro">Ruas em fundo escuro</option>
                  <option value="satelite">Foto de satélite</option>
                  <option value="relevo">Relevo</option>
                </select>
              </label>
            </div>
          </details>

          <div class="mapa">
            {MapaLeaflet ? (
              <MapaLeaflet
                modo={modo}
                base={base}
                lente={lente}
                filtroRisco={filtroRisco}
                selecao={selecao}
                aoSelecionarSetor={selecionarNoMapa}
                abrigos={abrigos.dados}
                mapa={mapa.dados}
                posicao={posicao}
                selecionado={selecionado}
                aoSelecionar={selecionarAbrigo}
                localVento={local} ventoDirecaoGraus={direcaoGraus}
                ventoVelocidadeKmh={ventoKmh}
                unidadeVento={unidades.vento}
              />
            ) : (
              <p class="mapa__carregando">
                {erroMapa
                  ? 'O mapa não pôde ser carregado. A lista abaixo tem as mesmas informações.'
                  : 'Carregando o mapa…'}
              </p>
            )}
          </div>

          <div class="mapa-orientacao">
            {modo === 'setores' ? 'Toque em uma área colorida para ver os detalhes.' :
              modo === 'abrigos' ? 'Toque em uma casa para ver a foto e os dados do local.' :
              rosa ? 'A sigla indica de onde vem o vento. A seta mostra para onde ele sopra.' : 'Sem dados de vento neste local.'}
          </div>
        </div>

        {modo === 'setores' && (
          <div class="conteudo conteudo--mapa">
            <h2 class="titulo-secao">
              {lente === 'risco' && 'Risco de inundação'}
              {lente === 'recorrencia' && 'Histórico de ocorrências'}
              {lente === 'populacao' && 'Pessoas na área'}
            </h2>

            <div class="mapa-resumo-grid" aria-label="Resumo de áreas mapeadas em Pelotas">
              <div class="mapa-resumo-card">
                <span class="mapa-resumo-card__rotulo">Setores SGB</span>
                <strong class="mapa-resumo-card__valor num">{resumoSgb?.total ?? '—'}</strong>
                <span class="mapa-resumo-card__sub">Mapeamento 2025</span>
              </div>
              <div class="mapa-resumo-card">
                <span class="mapa-resumo-card__rotulo">Risco muito alto</span>
                <strong class="mapa-resumo-card__valor num">{resumoSgb?.muitoAlto ?? '—'}</strong>
                <span class="mapa-resumo-card__sub">Atenção prioritária</span>
              </div>
              <div class="mapa-resumo-card">
                <span class="mapa-resumo-card__rotulo">
                  {mapaEhApi ? 'Áreas publicadas' : 'Áreas publicadas'}
                </span>
                <strong class="mapa-resumo-card__valor num">{mapaEhApi ? mapa.dados.alagamento.length : '—'}</strong>
                <span class="mapa-resumo-card__sub">
                  {mapaEhApi ? 'Defesa Civil' : 'Sem boletim'}
                </span>
              </div>
            </div>

            <ul class="legenda" aria-label="Legenda das áreas de risco">
              {referencia?.legendasPelotas[lente].map(({ cor, texto, hachura }) => (
                <li key={texto}>
                  <span
                    class={`amostra ${hachura ?? 'amostra--setor'}`}
                    style={hachura ? undefined : { background: cor }}
                    aria-hidden="true"
                  />
                  {texto}
                </li>
              ))}
              {mapa.dados.alagamento.length > 0 && (
                <li>
                  <span class="amostra amostra--area-dc" aria-hidden="true" />
                  {mapaEhApi
                    ? 'Área publicada pela Defesa Civil'
                    : mapaEhExemplo
                      ? 'Área de exemplo (offline)'
                      : 'Área salva (origem não verificada)'}
                </li>
              )}
            </ul>

            <div class="mapa-filtros" role="group" aria-label="Filtrar áreas por nível de risco">
              {(
                [
                  { id: 'todos', rotulo: `Todos (${resumoSgb?.total ?? 0})` },
                  { id: 'muito_alto', rotulo: `Muito alto (${resumoSgb?.muitoAlto ?? 0})` },
                  { id: 'alto', rotulo: `Alto (${resumoSgb?.alto ?? 0})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  class="mapa-filtro-chip"
                  aria-pressed={filtroRisco === f.id}
                  onClick={() => trocarFiltroRisco(f.id)}
                >
                  {f.rotulo}
                </button>
              ))}
            </div>

            <p class="sr-only" role="status" aria-live="polite">
              {anuncioSetor}
            </p>

            {setorAtivo && (
              <section class="cartao setor-dossie" aria-label="Área de risco selecionada">
                <div class="setor-dossie__topo">
                  <div class="setor-dossie__titulos">
                    <span class={`chip ${setorAtivo.risk_level === 'Muito alto' ? 'chip--alto' : 'chip--medio'}`}>
                      <TriangleAlert size={14} aria-hidden="true" />
                      Risco {setorAtivo.risk_level.toLocaleLowerCase('pt-BR')}
                    </span>
                    <h3 id="dossie-setor-titulo" tabIndex={-1}>
                      {setorAtivo.short_name}
                    </h3>
                    <span class="legenda-texto">
                      {setorAtivo.system} · Pico: {setorAtivo.peak_months}
                    </span>
                  </div>
                  <button type="button" class="setor-dossie__fechar" onClick={limparSetor} aria-label="Fechar detalhes da área">
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>

                <dl class="setor-metricas">
                  <div>
                    <dt>Lâmina típica</dt>
                    <dd class="num">~{setorAtivo.typical_depth_cm} cm</dd>
                    <span>máx. {setorAtivo.max_depth_cm} cm</span>
                  </div>
                  <div>
                    <dt>Pessoas na área</dt>
                    <dd class="num">{setorAtivo.people_estimated.toLocaleString('pt-BR')}</dd>
                    <span>{setorAtivo.dwellings.toLocaleString('pt-BR')} moradias</span>
                  </div>
                  <div>
                    <dt>Frequência</dt>
                    <dd class="num">{setorAtivo.recurrence_score}/5</dd>
                    <span>{setorAtivo.recurrence_label}</span>
                  </div>
                </dl>

                <p class="setor-dossie__mec">
                  <strong>Dinâmica:</strong>{' '}
                  {referencia?.formatarMecanismo(setorAtivo.dominant_mechanism) ?? setorAtivo.dominant_mechanism} ·{' '}
                  {setorAtivo.typical_duration}
                </p>
                <p class="setor-dossie__desc">{setorAtivo.description}</p>

                {abrigoDoSetor ? (
                  <div class="setor-dossie__abrigo">
                    <div>
                      <strong>Abrigo mais próximo desta área</strong>
                      <span>
                        {abrigoDoSetor.a.nome} · {distancia(abrigoDoSetor.km)} ·{' '}
                        {abrigoDoSetor.livres > 0 ? `${abrigoDoSetor.livres} vagas livres` : 'Lotado'}
                      </span>
                    </div>
                    <div class="setor-dossie__acoes">
                      <a class="btn btn--medio" href={href(`/mapa?abrigo=${abrigoDoSetor.a.id}`)}>
                        <Navigation size={18} aria-hidden="true" />
                        Ver abrigo
                      </a>
                      <a class="btn btn--sec btn--medio" href={href('/guias?tema=alagamento')}>
                        Guia de proteção
                      </a>
                    </div>
                  </div>
                ) : (
                  <div class="setor-dossie__acoes">
                    <a class="btn btn--sec btn--medio" href={href('/guias?tema=alagamento')}>
                      Guia de proteção
                    </a>
                    <a class="btn btn--sec btn--medio" href={href('/mapa?modo=ventos')}>
                      Ver vento
                    </a>
                  </div>
                )}
              </section>
            )}

            {areaPublicadaAtiva && (
              <section
                class="cartao setor-dossie"
                aria-label={
                  mapaEhApi
                    ? 'Área publicada selecionada'
                    : mapaEhExemplo
                      ? 'Área de exemplo selecionada'
                      : 'Área salva selecionada'
                }
              >
                <div class="setor-dossie__topo">
                  <div class="setor-dossie__titulos">
                    <span class={`chip ${areaPublicadaAtiva.risco === 'alto' ? 'chip--alto' : 'chip--medio'}`}>
                      <ShieldAlert size={14} aria-hidden="true" />
                      {mapaEhApi ? 'Área publicada' : mapaEhExemplo ? 'Exemplo offline' : 'Cache salvo'} · Risco{' '}
                      {areaPublicadaAtiva.risco}
                    </span>
                    <h3 id="dossie-area-titulo" tabIndex={-1}>
                      {areaPublicadaAtiva.nome}
                    </h3>
                    <span class="legenda-texto">
                      {mapaEhApi
                        ? 'Polígono publicado pela Defesa Civil de Pelotas'
                        : mapaEhExemplo
                          ? 'Dados de demonstração exibidos sem conexão ao servidor'
                          : 'Registro salvo sem origem verificada. Atualize com internet para confirmar com a Defesa Civil.'}
                    </span>
                  </div>
                  <button type="button" class="setor-dossie__fechar" onClick={limparSetor} aria-label="Fechar área selecionada">
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
                <div class="setor-dossie__acoes">
                  <a class="btn btn--medio" href={href('/alerta')}>
                    Ver alertas ativos
                  </a>
                  <a class="btn btn--sec btn--medio" href={href('/mapa?modo=abrigos')}>
                    Locais de abrigo
                  </a>
                </div>
              </section>
            )}

            <p class="legenda-texto">
              Toque em uma área no mapa ou na lista para ver profundidade típica, população estimada e abrigo próximo.
            </p>

            <section class="cartao mapa-lista-cartao">
              <ul class="lista-mapa" aria-label="Áreas de risco de inundação">
                {setoresFiltrados.map((setor) => {
                  const sel = selecao?.tipo !== 'area' && setor.id === selecao?.id;
                  const hachura =
                    lente === 'risco'
                      ? setor.risk_level === 'Muito alto'
                        ? 'amostra--hachura amostra--hachura-cruzada'
                        : 'amostra--hachura'
                      : 'amostra--setor';
                  const corItem = referencia?.corDoSetor(setor, lente);
                  return (
                    <li key={setor.id}>
                      <button
                        type="button"
                        class={`lista-mapa__item lista-mapa__setor${sel ? ' lista-mapa__item--selecionado' : ''}`}
                        aria-controls="mapa-pelotas"
                        aria-pressed={sel}
                        onClick={() => mostrarSetor(setor.id)}
                      >
                        <span
                          class={`amostra ${hachura}`}
                          style={lente === 'risco' ? undefined : { background: corItem }}
                          aria-hidden="true"
                        />
                        <span class="lista-mapa__nome">
                          <strong>{setor.short_name}</strong>
                          <span>
                            {lente === 'risco' && `${setor.system} · ~${setor.typical_depth_cm} cm típicos`}
                            {lente === 'recorrencia' && setor.recurrence_label}
                            {lente === 'populacao' && `${setor.people_estimated.toLocaleString('pt-BR')} pessoas estimadas`}
                          </span>
                        </span>
                        <span class={`chip ${setor.risk_level === 'Muito alto' ? 'chip--alto' : 'chip--medio'}`}>
                          {setor.risk_level}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {mapa.dados.alagamento.length > 0 && (
              <section class="cartao mapa-dc-bloco" aria-labelledby="t-monitoramento-dc">
                <div class="mapa-dc-bloco__cab">
                  <h3 id="t-monitoramento-dc" class="titulo-secao">
                    {mapaEhApi
                      ? 'Áreas publicadas pela Defesa Civil'
                      : mapaEhExemplo
                        ? 'Áreas de exemplo (sem conexão)'
                        : 'Áreas salvas (origem não verificada)'}
                  </h3>
                  <span class="legenda-texto">Atualizado às {hora(mapa.dados.atualizadoEm)}</span>
                </div>
                <ul
                  class="lista-mapa"
                  aria-label={
                    mapaEhApi
                      ? 'Áreas publicadas pela Defesa Civil'
                      : mapaEhExemplo
                        ? 'Áreas de exemplo (sem conexão)'
                        : 'Áreas salvas (origem não verificada)'
                  }
                >
                  {mapa.dados.alagamento.map((area) => {
                    const ativa = selecao?.tipo === 'area' && selecao.id === area.id;
                    return (
                      <li key={area.id}>
                        <button
                          type="button"
                          class={`lista-mapa__item lista-mapa__setor${ativa ? ' lista-mapa__item--selecionado' : ''}`}
                          aria-controls="mapa-pelotas"
                          aria-pressed={ativa}
                          onClick={() => mostrarAreaPublicada(area.id)}
                        >
                          <span class="amostra amostra--area-dc" aria-hidden="true" />
                          <span class="lista-mapa__nome">
                            <strong>{area.nome}</strong>
                            <span>
                              {mapaEhApi
                                ? 'Polígono de monitoramento publicado'
                                : mapaEhExemplo
                                  ? 'Demonstração local sem conexão ao servidor'
                                  : 'Registro salvo no aparelho; aguardando confirmação do servidor'}
                            </span>
                          </span>
                          <span class={`chip ${area.risco === 'alto' ? 'chip--alto' : 'chip--medio'}`}>
                            Risco {area.risco}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <p class="legenda-texto">
              Base cartográfica de risco: Serviço Geológico do Brasil (SGB, 2025) e Defesa Civil de Pelotas.{' '}
              <a href={href('/alerta')}>Ver alertas ativos</a>
            </p>
            {erroReferencia && <p role="status">Os dados das áreas de risco estão indisponíveis.</p>}
          </div>
        )}

        <div class="conteudo conteudo--mapa" hidden={modo === 'setores'}>
          <ul class="legenda" aria-label="Legenda do mapa">
            {posicao.real && <li><span class="amostra amostra--voce" aria-hidden="true" />Você</li>}
            {modo === 'abrigos' ? (
              <li>
                <span class="amostra amostra--abrigo" aria-hidden="true" />
                Local de abrigo
              </li>
            ) : (
              <>
                {temFaixaVento && (
                  <li>
                    <span class="amostra amostra--vento" aria-hidden="true" />
                    Faixa de vento forte
                  </li>
                )}
                {rosa && (
                  <li>
                    <span class="amostra amostra--vetor-vento" aria-hidden="true">
                      ↑
                    </span>
                    Sentido do vento
                  </li>
                )}
              </>
            )}
          </ul>

          <p class="sr-only" role="status">
            {modo === 'abrigos'
              ? `Mostrando ${listaAbrigos.length} locais de abrigo no mapa e na lista.`
              : semVento ? 'Vento indisponível' : `Vento: ${classifVento.rotulo}, rajadas de ${rajadaFmt.textoAcessivel}.`}
          </p>

          {modo === 'abrigos' && (
            <>
              <h2 class="titulo-secao">Locais de abrigo</h2>
              {!abrigos.salvoEm && <p class="aviso-info">Locais utilizados em 2024. Confirme a abertura e as vagas pelo 199 antes de sair.</p>}
              <section class="cartao mapa-lista-cartao">
                {listaAbrigos.length === 0 ? (
                  <div class="vazio">
                    <House size={28} aria-hidden="true" />
                    <p style={{ color: 'var(--tinta)', fontWeight: 700 }}>Nenhuma abertura confirmada.</p>
                    <p>Em emergência ou necessidade de acolhimento, ligue 199 (Defesa Civil) ou 193 (Bombeiros).</p>
                  </div>
                ) : (
                  <ul class="lista-mapa" aria-label="Locais de abrigo">
                    {listaAbrigos.map(({ a, km }) => {
                      return (
                        <li key={a.id}>
                          <a
                            id={`abrigo-${a.id}`}
                            href={href(`/mapa?abrigo=${a.id}`)}
                            class={`lista-mapa__item${a.id === selecionado ? ' lista-mapa__item--selecionado' : ''}`}
                            aria-current={a.id === selecionado ? 'true' : undefined}
                            style={{ color: 'var(--tinta)', textDecoration: 'none' }}
                            onClick={(e) => {
                              e.preventDefault();
                              selecionarAbrigo(a.id);
                            }}
                          >
                            <FotoAbrigo a={a} mini />
                            <span class="lista-mapa__nome">
                              <strong>{a.nome}</strong>
                              <span>{a.bairro}{posicao.real && ' · ' + distancia(km)}</span>
                              <Lotacao a={a} mini agora={agoraMs} />
                            </span>
                          </a>
                          {a.id === selecionado && (
                            <div class="secao" style={{ padding: '10px 0' }}>
                              <FotoAbrigo a={a} />
                              <span>{a.endereco} · {a.bairro}</span>
                              <Lotacao a={a} agora={agoraMs} />
                              {a.aberto && <a class="btn btn--medio" href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(a.endereco + ', Pelotas RS')} target="_blank" rel="noopener">Ver rota</a>}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              <p class="legenda-texto" style={{ marginTop: '4px' }}>
                {posicao.real
                  ? 'Distâncias em linha reta a partir da sua localização.'
                  : 'Ative a localização para ver as distâncias.'}
              </p>
              <button
                type="button"
                class="btn btn--sec btn--medio btn--auto"
                onClick={usarLocalizacao}
                disabled={buscando}
              >
                <LocateFixed size={20} aria-hidden="true" />
                {buscando ? 'Buscando localização…' : 'Usar minha localização'}
              </button>
            </>
          )}

          {modo === 'ventos' && semVento && <section class="cartao vento-painel">
            <h2>Vento · {local.nome}</h2><p>Sem dados para este local.</p>
            <button class="btn btn--medio" onClick={atualizarClimaMapa} disabled={atualizandoVento}>Atualizar vento</button>
          </section>}
          {modo === 'ventos' && !semVento && (
            <div class="secao"  style={{ gap: '12px' }}>
              <section class="cartao vento-painel" aria-labelledby="t-vento-condicao">
                <div class="vento-painel__topo">
                  <div>
                    <h2 id="t-vento-condicao" class="titulo-secao">
                      Condição do vento
                    </h2>
                    <div class="vento-painel__meta">
                      <span class={`previsao__selo${aoVivoVento ? ' previsao__selo--real' : ''}`}>
                        {aoVivoVento ? <Wifi size={14} aria-hidden="true" /> : <CloudOff size={14} aria-hidden="true" />}
                        {aoVivoVento ? 'Estimativa atual' : 'Dados salvos'}
                      </span>
                      <span class="legenda-texto">
                        Open-Meteo · {local.nome} · {diaHora(climaLocal.dados.atualizadoEm)}
                      </span>
                    </div>
                  </div>
                  <div class="vento-painel__acoes">
                      <span class={`chip ${classifVento.chipClass}`}>
                        {classifVento.nivel === 'normal' ? (
                          <Wind size={14} aria-hidden="true" />
                        ) : (
                          <TriangleAlert size={14} aria-hidden="true" />
                        )}
                        {classifVento.rotulo}
                      </span>
                    <button
                      type="button"
                      class="previsao__atualizar"
                      aria-label="Atualizar dados do vento"
                      disabled={atualizandoVento}
                      onClick={atualizarClimaMapa}
                    >
                      <RefreshCw size={18} aria-hidden="true" class={atualizandoVento ? 'girando' : undefined} />
                    </button>
                  </div>
                </div>

                {desatualizadoVento && (
                  <p class="aviso-info aviso-info--neutro">
                    <CloudOff size={18} aria-hidden="true" />
                    <span>
                      Não foi possível confirmar o vento atual. Exibindo o registro salvo de{' '}
                      <strong>{diaHora(climaLocal.dados.atualizadoEm)}</strong>.
                    </span>
                  </p>
                )}

                <dl class="vento-metricas">
                  <div>
                    <dt>Vento</dt>
                    <dd class="num">
                      <span aria-hidden="true">
                        {ventoFmt.valor} <span class="previsao__uni">{ventoFmt.unidade}</span>
                      </span>
                      <span class="sr-only">{ventoFmt.textoAcessivel}</span>
                    </dd>
                    <span>Velocidade média a 10 m</span>
                  </div>
                  <div>
                    <dt>Rajadas</dt>
                    <dd class="num">
                      <span aria-hidden="true">
                        {rajadaFmt.valor} <span class="previsao__uni">{rajadaFmt.unidade}</span>
                      </span>
                      <span class="sr-only">{rajadaFmt.textoAcessivel}</span>
                    </dd>
                    <span>Pico momentâneo</span>
                  </div>
                  <div>
                    <dt>Direção</dt>
                    <dd class="vento-direcao">
                      <Compass
                        size={18}
                        aria-hidden="true"
                        style={rosa ? { transform: `rotate(${rosa.grausFluxo}deg)`, color: 'var(--azul-700)' } : { color: 'var(--texto-3)' }}
                      />
                      <span>{rosa ? rosa.sigla : '—'}</span>
                    </dd>
                    <span>{rosa ? `Vem de ${rosa.nome.toLowerCase()}` : 'Direção indisponível'}</span>
                  </div>
                </dl>

                {!semVento && <p style={{ fontSize: '15px', lineHeight: 1.45 }}>{classifVento.resumo}</p>}

                {impactoLagoa && rosa && (
                  <p class="aviso-info">
                    <Waves size={20} aria-hidden="true" />
                    <span>
                      Vento vindo do quadrante <strong>{rosa.nome.toLowerCase()}</strong> tende a empurrar a água da
                      Lagoa dos Patos contra o Laranjal, a Colônia Z3 e o Canal São Gonçalo.
                    </span>
                  </p>
                )}

                <div class="vento-unidades-linha">
                  <span class="legenda-texto">Unidade do vento:</span>
                  <div class="previsao__seg" role="group" aria-label="Unidade de velocidade do vento">
                    {UNIDADES_VENTO.map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        class="previsao__seg-btn"
                        aria-pressed={unidades.vento === op.id}
                        aria-label={op.desc}
                        onClick={() => salvarUnidadesClima({ ...unidades, vento: op.id })}
                      >
                        {op.rotulo}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section class="cartao vento-horas" aria-labelledby="t-vento-horas">
                <h3 id="t-vento-horas" class="titulo-secao">
                  Previsão do vento nas próximas horas
                </h3>
                {horasVento.length > 0 ? (
                  <ul class="vento-horas__lista">
                    {horasVento.map((h) => {
                      const vFmt = formatarVento(h.ventoKmh, unidades.vento);
                      const rFmt = formatarVento(h.rajadaKmh, unidades.vento);
                      const dir = rosaDosVentos(h.direcaoGraus);
                      const ePico = !semVento && picoRajadaHoras >= 35 && h.rajadaKmh === picoRajadaHoras;
                      const larguraPct = Math.max(8, Math.min(100, Math.round(h.rajadaKmh)));
                      const nivelBarra =
                        h.rajadaKmh >= 90 ? 'extremo' : h.rajadaKmh >= 60 ? 'severo' : h.rajadaKmh >= 35 ? 'atencao' : 'normal';
                      return (
                        <li key={h.em} class={`vento-horas__item${ePico ? ' vento-horas__item--pico' : ''}`}>
                          <span class="vento-horas__hora num">{formatarHoraCurta(h.em)}</span>
                          <div class="vento-horas__barra-wrap">
                            <div class="vento-horas__barra-topo">
                              <span class="num">
                                <strong>{rFmt.valor}</strong> {rFmt.unidade} de rajada · {vFmt.valor} {vFmt.unidade} méd.
                              </span>
                              <span class="vento-horas__dir">
                                <span
                                  class="vento-horas__seta"
                                  style={{ transform: `rotate(${dir.grausFluxo}deg)` }}
                                  aria-hidden="true"
                                >
                                  ↑
                                </span>
                                {dir.sigla}
                                {ePico && <span class="chip chip--alto">Pico previsto</span>}
                              </span>
                            </div>
                            <span class="vento-horas__trilha" aria-hidden="true">
                              <span class={`vento-horas__fill vento-horas__fill--${nivelBarra}`} style={{ width: `${larguraPct}%` }} />
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p class="legenda-texto">
                    As horas salvas anteriores já expiraram ou ainda não foram baixadas. Toque no botão de atualizar
                    acima para carregar a previsão de vento.
                  </p>
                )}
              </section>

              {mapaEhApi && <section class="cartao vento-boletim" aria-labelledby="t-vento-faixa">
                <div class="vento-boletim__cab">
                  <CircleAlert size={20} aria-hidden="true" style={{ color: 'var(--azul-700)', flexShrink: 0 }} />
                  <h3 id="t-vento-faixa" class="titulo-secao">
                    {mapa.dados.ventos.titulo}
                  </h3>
                </div>
                <p class="legenda-texto">
                  {mapaEhApi
                    ? temFaixaVento
                      ? `Faixa publicada pela Defesa Civil · mapa atualizado às ${hora(mapa.dados.atualizadoEm)}`
                      : `Sem faixa de vento forte publicada pela Defesa Civil · mapa atualizado às ${hora(mapa.dados.atualizadoEm)}`
                    : mapaEhExemplo
                      ? 'Faixa de exemplo para demonstração sem conexão ao servidor'
                      : temFaixaVento
                        ? `Faixa salva sem origem verificada (mapa atualizado às ${hora(mapa.dados.atualizadoEm)})`
                        : `Registro de mapa salvo sem origem verificada (atualizado às ${hora(mapa.dados.atualizadoEm)})`}
                </p>
                <p style={{ fontSize: '15px', lineHeight: 1.5 }}>{mapa.dados.ventos.descricao}</p>
                <p class="legenda-texto">
                  Setores com maior exposição a rajadas: Orla do Laranjal, Colônia Z3, São Gonçalo e áreas abertas.
                </p>
                <div class="setor-dossie__acoes">
                  <a class="btn btn--medio" href={href('/guias?tema=ventos')}>
                    Guia de vento e granizo
                  </a>
                  <a class="btn btn--sec btn--medio" href={href('/mapa?modo=abrigos')}>
                    Ver locais de abrigo
                  </a>
                </div>
              </section>}
            </div>
          )}
        </div>
      </main>
      <NavInferior atual="mapa" />
    </div>
  );
}
