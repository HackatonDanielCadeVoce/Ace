import { AjustesSimulacao } from './AjustesSimulacao';
import { cenarioPelotas as cenarioReferencia } from '../dados/cenarioMapa';
import { CloudRainWind, House, Layers, LocateFixed, Wind } from 'lucide-preact';
import type { FunctionComponent } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { gravar, useSalvo } from '../armazenamento';
import { avisar } from '../components/Avisos';
import { CabecalhoSimples, NavInferior } from '../components/Estrutura';
import { POSICAO_PADRAO } from '../config';
import { useAbrigos, useMapa } from '../dados';
import type { CamadaCenario, CamadasCenario } from '../dados/cenarioMapa';
import type { LenteMapa } from '../dados/mapaPelotas';
import { distancia, hora, kmEntre } from '../lib/formato';
import { obterLocalizacao, type Posicao } from '../lib/localizacao';
import { href, navegar, type Rota } from '../rotas';
import type { BaseMapa, Modo } from './MapaLeaflet';
import { PadroesMapa } from './PadroesMapa';

type PropsMapa = Parameters<typeof import('./MapaLeaflet').MapaLeaflet>[0];

const MODOS: { id: Modo; rotulo: string; Icone: typeof House }[] = [
  { id: 'setores', rotulo: 'Áreas de risco', Icone: Layers },
  { id: 'abrigos', rotulo: 'Abrigos', Icone: House },
  { id: 'alagamento', rotulo: 'Simulação', Icone: CloudRainWind },
  { id: 'ventos', rotulo: 'Ventos fortes', Icone: Wind },
];

/** A03 · Mapa. Cada modo troca a camada do mapa e a lista abaixo dele (a lista é a versão acessível). */
export function Mapa({ rota }: { rota: Rota }) {
  const abrigos = useAbrigos();
  const mapa = useMapa();
  const posicao = useSalvo<Posicao>('posicao', POSICAO_PADRAO);
  const selecionado = rota.params.get('abrigo') ?? undefined;
  const modoUrl = rota.params.get('modo') as Modo | null;
  const modo = modoUrl && MODOS.some((m) => m.id === modoUrl) ? modoUrl : selecionado ? 'abrigos' : 'setores';
  const [resultadoCenario, setResultadoCenario] = useState(cenarioReferencia);
  const [base, setBase] = useState<BaseMapa>('osm');
  const [lente, setLente] = useState<LenteMapa>('risco');
  const [selecao, setSelecao] = useState<{ id: string }>();
  const setorSelecionado = selecao?.id ?? '';
  const [camadasCenario, setCamadasCenario] = useState<CamadasCenario>({ agua: true, areas: true, acessos: true });
  const [referencia, setReferencia] = useState<typeof import('../dados/mapaPelotas')>();
  const [erroReferencia, setErroReferencia] = useState(false);
  const [cenario, setCenario] = useState<typeof import('./CenarioInundacao')>();
  const PainelCenario = cenario?.CenarioInundacao;
  const ContextoCenario = cenario?.ContextoCenario;
  const [erroCenario, setErroCenario] = useState(false);
  const [MapaLeaflet, setMapaLeaflet] = useState<FunctionComponent<PropsMapa> | null>(null);
  const [erroMapa, setErroMapa] = useState(false);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    import('./MapaLeaflet').then((m) => setMapaLeaflet(() => m.MapaLeaflet)).catch(() => setErroMapa(true));
    import('../dados/mapaPelotas').then(setReferencia).catch(() => setErroReferencia(true));
  }, []);

  useEffect(() => {
    if (modo === 'alagamento') {
      import('./CenarioInundacao').then(setCenario).catch(() => setErroCenario(true));
    }
  }, [modo]);

  const trocarModo = (m: Modo) => navegar(m === 'setores' ? '/mapa' : `/mapa?modo=${m}`, true);
  const selecionarArea = useCallback((id: string) => setSelecao({ id }), []);

  function alternarCamada(id: CamadaCenario) {
    setCamadasCenario((atual) => ({ ...atual, [id]: !atual[id] }));
  }

  function mostrarSetor(id: string) {
    if (modo === 'alagamento' && !camadasCenario.areas) {
      setCamadasCenario((atual) => ({ ...atual, areas: true }));
    }
    selecionarArea(id);
    const mapa = document.getElementById('mapa-pelotas');
    mapa?.focus({ preventScroll: true });
    mapa?.scrollIntoView({ block: 'nearest' });
  }

  function limparSetor() {
    setSelecao(undefined);
    const mapa = document.getElementById('mapa-pelotas');
    mapa?.focus({ preventScroll: true });
    mapa?.scrollIntoView({ block: 'nearest' });
  }

  const selecionar = (id: string) => {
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

  const lista = abrigos.dados
    .map((a) => ({ a, km: kmEntre(posicao, a), livres: Math.max(0, a.capacidade - a.ocupadas) }))
    .sort((x, y) => x.km - y.km);
  const areaAtiva = referencia?.setoresPelotas.find((setor) => setor.id === setorSelecionado);
  const metaMapa = modo === 'alagamento' || modo === 'setores' ? 'Pelotas' : `Atualizado às ${hora(mapa.dados.atualizadoEm)}`;

  return (
    <div class="tela">
      <CabecalhoSimples titulo="Mapa" meta={metaMapa} />
      <PadroesMapa />

      <main id="conteudo">
        <div class="camadas" role="group" aria-label="Camadas do mapa">
          {MODOS.map(({ id, rotulo, Icone }) => (
            <button key={id} type="button" class="camada" aria-pressed={modo === id} onClick={() => trocarModo(id)}>
              <Icone size={24} aria-hidden="true" />
              {rotulo}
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

        {modo === 'alagamento' && <AjustesSimulacao aoSimular={setResultadoCenario} />}

        {modo === 'alagamento' && ContextoCenario && <ContextoCenario cenarioPelotas={resultadoCenario} />}

        <div class={`mapa${modo === 'alagamento' ? ' mapa--cenario' : ''}`}>
          {MapaLeaflet ? (
            <MapaLeaflet
              cenarioPelotas={resultadoCenario}
              modo={modo}
              base={base}
              lente={lente}
              selecao={selecao}
              aoSelecionarSetor={selecionarArea}
              camadasCenario={camadasCenario}
              abrigos={abrigos.dados}
              mapa={mapa.dados}
              posicao={posicao}
              selecionado={selecionado}
              aoSelecionar={selecionar}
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
            </ul>
            <p class="legenda-texto">Toque em uma área colorida ou escolha um local na lista.</p>
            <p class="legenda-texto">
              Mapa de risco do Serviço Geológico do Brasil, de 2025. <a href={href('/alerta')}>Ver alertas</a>
            </p>
            <div class="mapa-area-ativa" role="status">
              {areaAtiva && (
                <>
                  <strong>{areaAtiva.short_name}</strong>
                  <span>Risco de inundação {areaAtiva.risk_level.toLocaleLowerCase('pt-BR')}</span>
                </>
              )}
            </div>
            <ul class="lista-mapa" aria-label="Áreas de risco de inundação">
              {referencia?.setoresPelotas.map((setor) => (
                <li key={setor.id}>
                  <button
                    type="button"
                    class={`lista-mapa__item lista-mapa__setor${setor.id === setorSelecionado ? ' lista-mapa__item--selecionado' : ''}`}
                    aria-controls="mapa-pelotas"
                    aria-pressed={setor.id === setorSelecionado}
                    onClick={() => mostrarSetor(setor.id)}
                  >
                    <span class="lista-mapa__nome">
                      <strong>{setor.short_name}</strong>
                      <span>
                        {lente === 'risco' && `Risco ${setor.risk_level.toLocaleLowerCase('pt-BR')}`}
                        {lente === 'recorrencia' && setor.recurrence_label}
                        {lente === 'populacao' && `${setor.people_estimated.toLocaleString('pt-BR')} pessoas estimadas`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {erroReferencia && <p role="status">Os dados das áreas de risco estão indisponíveis.</p>}
          </div>
        )}

        {modo === 'alagamento' && (
          PainelCenario ? (
            <PainelCenario
              cenarioPelotas={resultadoCenario}
              selecionada={setorSelecionado}
              mostrarArea={mostrarSetor}
              limparArea={limparSetor}
              camadas={camadasCenario}
              alternarCamada={alternarCamada}
            />
          ) : (
            <p class="conteudo conteudo--mapa" role="status">
              {erroCenario ? 'Os resultados da simulação estão indisponíveis.' : 'Carregando os resultados da simulação…'}
            </p>
          )
        )}

        <div class="conteudo conteudo--mapa" hidden={modo === 'setores' || modo === 'alagamento'}>
          <ul class="legenda" aria-label="Legenda do mapa">
            <li>
              <span class="amostra amostra--voce" aria-hidden="true" />
              Você
            </li>
            {modo === 'abrigos' ? (
              <li><span class="amostra amostra--abrigo" aria-hidden="true" />Abrigo</li>
            ) : (
              <li><span class="amostra amostra--vento" aria-hidden="true" />Vento forte</li>
            )}
          </ul>

          <p class="sr-only" role="status">
            {modo === 'abrigos'
              ? `Mostrando ${lista.length} abrigos abertos no mapa e na lista.`
              : 'Mostrando a faixa de ventos fortes.'}
          </p>
          <div>
            {modo === 'abrigos' && (
              <>
                <h2 class="sr-only">Abrigos abertos, do mais perto ao mais longe</h2>
                <ul class="lista-mapa" aria-label="Abrigos abertos">
                  {lista.map(({ a, km, livres }) => {
                    const quaseLotado = livres > 0 && a.capacidade > 0 && a.ocupadas / a.capacidade >= 0.9;
                    const atualizadoMs = Date.parse(a.ocupacaoAtualizadaEm);
                    const desatualizado =
                      Number.isFinite(atualizadoMs) && Date.now() - atualizadoMs > 2 * 60 * 60 * 1000;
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
                          selecionar(a.id);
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
              <div class="secao" style={{ gap: '8px', paddingTop: '4px' }}>
                <h2 style={{ fontSize: '17px', fontWeight: 700 }}>{mapa.dados.ventos.titulo}</h2>
                <p style={{ fontSize: '16px', lineHeight: 1.45 }}>{mapa.dados.ventos.descricao}</p>
                <a
                  href={href('/alerta')}
                  style={{
                    fontSize: '16px',
                    fontWeight: 700,
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  O que fazer durante o vendaval
                </a>
              </div>
            )}
          </div>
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
