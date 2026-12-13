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
import { atualizarMapa, atualizarVentoPelotas, origemDoMapa, useAbrigos, useMapa, useVentoPelotas } from '../dados';
import { PREVISAO_EXEMPLO } from '../dados/exemplo';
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
  { id: 'ventos', rotulo: 'Ventos fortes', Icone: Wind },
];

const UNIDADES_VENTO: { id: UnidadeVento; rotulo: string; desc: string }[] = [
  { id: 'kmh', rotulo: 'km/h', desc: 'Quilômetros por hora' },
  { id: 'ms', rotulo: 'm/s', desc: 'Metros por segundo' },
  { id: 'mph', rotulo: 'mph', desc: 'Milhas por hora' },
];

const VALIDADE_VENTO_MS = 45 * 60 * 1000;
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
  const ventoPelotas = useVentoPelotas();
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
  }, [modo, online, selecionado, ventoPelotas.dados.atualizadoEm, abrigos.salvoEm]);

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

    if (modo === 'ventos' && ventoPelotas.dados.fonte === 'open-meteo') {
      const atualizadoMs = Date.parse(ventoPelotas.dados.atualizadoEm);
      if (Number.isFinite(atualizadoMs)) {
        marcos.push(atualizadoMs + VALIDADE_VENTO_MS + 100);
      }
      for (const h of ventoPelotas.dados.proximasHorasVento ?? []) {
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
    ventoPelotas.dados.fonte,
    ventoPelotas.dados.atualizadoEm,
    ventoPelotas.dados.proximasHorasVento,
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

  function focarElemento(id: string) {
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ block: 'nearest' });
      el?.focus({ preventScroll: true });
    });
  }

  function mostrarSetor(id: string) {
    selecionarArea(id, 'setor');
    focarElemento('dossie-setor-titulo');
  }

  function mostrarAreaPublicada(id: string) {
    selecionarArea(id, 'area');
    focarElemento('dossie-area-titulo');
  }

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
    const [okVento, okMapa] = await Promise.all([atualizarVentoPelotas(), atualizarMapa()]);
    setAtualizandoVento(false);
    if (!okVento && !okMapa) {
      avisar(
        online
          ? 'Não foi possível atualizar os dados de vento de Pelotas agora.'
          : 'Sem internet. Mostrando o último registro salvo para Pelotas.',
      );
    } else if (!okVento) {
      avisar('A faixa da Defesa Civil foi atualizada, mas a previsão de vento de Pelotas falhou agora.');
    } else if (!okMapa) {
      avisar('O vento de Pelotas foi atualizado, mas a faixa publicada pela Defesa Civil não pôde ser atualizada agora.');
    }
  }

  const listaAbrigos = abrigos.dados
    .map((a) => ({ a, km: kmEntre(posicao, a), livres: Math.max(0, a.capacidade - a.ocupadas) }))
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
        return candidatos.find((c) => c.a.aberto && c.livres > 0) ?? candidatos[0];
      })()
    : undefined;

  const atualClima = ventoPelotas.dados.atual ?? PREVISAO_EXEMPLO.atual!;
  const ventoKmh = Math.round(atualClima.ventoKmh ?? 0);
  const rajadaKmh = Math.round(Math.max(atualClima.rajadaKmh ?? 0, ventoKmh));
  const direcaoGraus =
    typeof atualClima.direcaoVentoGraus === 'number' && Number.isFinite(atualClima.direcaoVentoGraus)
      ? atualClima.direcaoVentoGraus
      : undefined;

  const ehExemploVento = ventoPelotas.dados.fonte !== 'open-meteo';
  const atualizadoVentoMs = Date.parse(ventoPelotas.dados.atualizadoEm);
  const frescoVento =
    !ehExemploVento && Number.isFinite(atualizadoVentoMs) && agoraMs - atualizadoVentoMs <= VALIDADE_VENTO_MS;
  const aoVivoVento = frescoVento && online;
  const desatualizadoVento = !ehExemploVento && !aoVivoVento;

  const rosa = direcaoGraus !== undefined ? rosaDosVentos(direcaoGraus) : null;
  const classifVento = classificarVento(ventoKmh, rajadaKmh);
  const impactoLagoa =
    !ehExemploVento && direcaoGraus !== undefined && ventoEmpurraLagoa(direcaoGraus, rajadaKmh);

  const agoraLimiteMs = agoraMs - VALIDADE_VENTO_MS;
  const horasVento = ehExemploVento
    ? (ventoPelotas.dados.proximasHorasVento ?? PREVISAO_EXEMPLO.proximasHorasVento ?? [])
    : (ventoPelotas.dados.proximasHorasVento ?? []).filter((h) => {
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
  const metaMapa = modo === 'setores' ? 'Pelotas · SGB' : `Atualizado às ${hora(mapa.dados.atualizadoEm)}`;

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

        <details class="mapa-ajustes">
          <summary>Opções do mapa</summary>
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
              aoSelecionarSetor={selecionarArea}
              abrigos={abrigos.dados}
              mapa={mapa.dados}
              posicao={posicao}
              selecionado={selecionado}
              aoSelecionar={selecionarAbrigo}
              ventoDirecaoGraus={direcaoGraus}
              ventoRajadaKmh={rajadaKmh}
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
                  {mapaEhApi ? 'Áreas publicadas' : mapaEhExemplo ? 'Áreas de exemplo' : 'Áreas salvas'}
                </span>
                <strong class="mapa-resumo-card__valor num">{mapa.dados.alagamento.length}</strong>
                <span class="mapa-resumo-card__sub">
                  {mapaEhApi ? 'Defesa Civil' : mapaEhExemplo ? 'Modo offline' : 'Origem não verificada'}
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
                      <a class="btn btn--sec btn--medio" href={href('/alerta')}>
                        Guia de proteção
                      </a>
                    </div>
                  </div>
                ) : (
                  <div class="setor-dossie__acoes">
                    <a class="btn btn--sec btn--medio" href={href('/alerta')}>
                      Guia de proteção
                    </a>
                    <a class="btn btn--sec btn--medio" href={href('/mapa?modo=ventos')}>
                      Ver ventos fortes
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
                    Abrigos abertos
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
            <li>
              <span class="amostra amostra--voce" aria-hidden="true" />
              Você
            </li>
            {modo === 'abrigos' ? (
              <li>
                <span class="amostra amostra--abrigo" aria-hidden="true" />
                Abrigo aberto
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
              ? `Mostrando ${listaAbrigos.length} abrigos abertos no mapa e na lista.`
              : `Condição do vento para Pelotas: ${ehExemploVento ? 'cenário de demonstração' : classifVento.rotulo}, rajadas de ${rajadaFmt.textoAcessivel}.`}
          </p>

          {modo === 'abrigos' && (
            <>
              <h2 class="titulo-secao">Abrigos abertos</h2>
              <section class="cartao mapa-lista-cartao">
                {listaAbrigos.length === 0 ? (
                  <div class="vazio">
                    <House size={28} aria-hidden="true" />
                    <p style={{ color: 'var(--tinta)', fontWeight: 700 }}>Nenhum abrigo aberto neste momento.</p>
                    <p>Em emergência ou necessidade de acolhimento, ligue 199 (Defesa Civil) ou 193 (Bombeiros).</p>
                  </div>
                ) : (
                  <ul class="lista-mapa" aria-label="Abrigos abertos">
                    {listaAbrigos.map(({ a, km, livres }) => {
                      const quaseLotado = livres > 0 && a.capacidade > 0 && a.ocupadas / a.capacidade >= 0.9;
                      const atualizadoMs = Date.parse(a.ocupacaoAtualizadaEm);
                      const desatualizado =
                        Number.isFinite(atualizadoMs) && agoraMs - atualizadoMs > VALIDADE_ABRIGO_MS;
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
                            <House size={24} aria-hidden="true" style={{ color: 'var(--azul-700)', flexShrink: 0 }} />
                            <span class="lista-mapa__nome">
                              <strong>{a.nome}</strong>
                              <span>{a.bairro}</span>
                            </span>
                            <span class="lista-mapa__dados">
                              <span class="lista-mapa__dist">{distancia(km)}</span>
                              <span class={`vagas${quaseLotado || livres === 0 ? ' vagas--poucas' : ''}`}>
                                {livres === 0
                                  ? 'Lotado'
                                  : quaseLotado
                                    ? `Quase lotado · ${livres} vagas`
                                    : `${livres} vagas livres`}
                              </span>
                            </span>
                          </a>
                          {a.id === selecionado && (
                            <DetalheAbrigo
                              lat={a.lat}
                              lng={a.lng}
                              endereco={`${a.endereco} · ${a.bairro}`}
                              desatualizado={desatualizado}
                            />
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
                  : 'Distâncias em linha reta a partir de um ponto de exemplo no Laranjal.'}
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

          {modo === 'ventos' && (
            <div class="secao" style={{ gap: '12px' }}>
              <section class="cartao vento-painel" aria-labelledby="t-vento-condicao">
                <div class="vento-painel__topo">
                  <div>
                    <h2 id="t-vento-condicao" class="titulo-secao">
                      Condição do vento
                    </h2>
                    <div class="vento-painel__meta">
                      <span class={`previsao__selo${aoVivoVento ? ' previsao__selo--real' : ''}`}>
                        {aoVivoVento ? <Wifi size={14} aria-hidden="true" /> : <CloudOff size={14} aria-hidden="true" />}
                        {aoVivoVento ? 'Tempo real' : ehExemploVento ? 'Demonstração' : 'Cache salvo'}
                      </span>
                      <span class="legenda-texto">
                        Pelotas, RS · {diaHora(ventoPelotas.dados.atualizadoEm)}
                      </span>
                    </div>
                  </div>
                  <div class="vento-painel__acoes">
                    {ehExemploVento ? (
                      <span class="chip chip--info">
                        <Wind size={14} aria-hidden="true" />
                        Cenário de exemplo
                      </span>
                    ) : (
                      <span class={`chip ${classifVento.chipClass}`}>
                        {classifVento.nivel === 'normal' ? (
                          <Wind size={14} aria-hidden="true" />
                        ) : (
                          <TriangleAlert size={14} aria-hidden="true" />
                        )}
                        {classifVento.rotulo}
                      </span>
                    )}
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

                {ehExemploVento && (
                  <p class="aviso-info aviso-info--neutro">
                    <CircleAlert size={18} aria-hidden="true" />
                    <span>
                      Valores de exemplo para demonstração (não são medições atuais). Toque em atualizar quando houver
                      conexão para consultar o vento real de Pelotas.
                    </span>
                  </p>
                )}

                {desatualizadoVento && (
                  <p class="aviso-info aviso-info--neutro">
                    <CloudOff size={18} aria-hidden="true" />
                    <span>
                      Não foi possível confirmar o vento atual. Exibindo o registro salvo de{' '}
                      <strong>{diaHora(ventoPelotas.dados.atualizadoEm)}</strong>.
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

                {!ehExemploVento && <p style={{ fontSize: '15px', lineHeight: 1.45 }}>{classifVento.resumo}</p>}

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
                      const ePico = !ehExemploVento && picoRajadaHoras >= 35 && h.rajadaKmh === picoRajadaHoras;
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
                    acima para carregar a previsão de vento de Pelotas.
                  </p>
                )}
              </section>

              <section class="cartao vento-boletim" aria-labelledby="t-vento-faixa">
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
                  <a class="btn btn--medio" href={href('/alerta')}>
                    O que fazer durante o vendaval
                  </a>
                  <a class="btn btn--sec btn--medio" href={href('/mapa?modo=abrigos')}>
                    Ver abrigos abertos
                  </a>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
      <NavInferior atual="mapa" />
    </div>
  );
}

function DetalheAbrigo({
  lat,
  lng,
  endereco,
  desatualizado = false,
}: {
  lat: number;
  lng: number;
  endereco: string;
  desatualizado?: boolean;
}) {
  const rota = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
  return (
    <div style={{ padding: '0 0 12px 36px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <span class="legenda-texto">{endereco}</span>
      {desatualizado && (
        <span class="legenda-texto" style={{ color: 'var(--fase-durante-fg)', fontWeight: 600 }}>
          Ocupação atualizada há mais de 2 horas. Confirme as vagas pelo 199.
        </span>
      )}
      <a class="btn btn--medio btn--auto" href={rota} target="_blank" rel="noopener">
        Abrir rota no app de mapas
        <span class="sr-only"> (abre outro aplicativo; precisa de internet)</span>
      </a>
    </div>
  );
}
