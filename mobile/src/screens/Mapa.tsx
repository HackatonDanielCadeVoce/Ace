import { CloudRainWind, House, Layers, LocateFixed, Wind } from 'lucide-preact';
import type { FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { gravar, useSalvo } from '../armazenamento';
import { avisar } from '../components/Avisos';
import { CabecalhoSimples, NavInferior } from '../components/Estrutura';
import { POSICAO_PADRAO } from '../config';
import { useAbrigos, useMapa } from '../dados';
import type { LenteMapa } from '../dados/mapaPelotas';
import { distancia, hora, kmEntre } from '../lib/formato';
import { obterLocalizacao, type Posicao } from '../lib/localizacao';
import { href, navegar, type Rota } from '../rotas';
import type { BaseMapa, Modo } from './MapaLeaflet';

type PropsMapa = Parameters<typeof import('./MapaLeaflet').MapaLeaflet>[0];

const MODOS: { id: Modo; rotulo: string; Icone: typeof House }[] = [
  { id: 'setores', rotulo: 'Áreas de risco', Icone: Layers },
  { id: 'abrigos', rotulo: 'Abrigos', Icone: House },
  { id: 'alagamento', rotulo: 'Alagamento', Icone: CloudRainWind },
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
  const [base, setBase] = useState<BaseMapa>('osm');
  const [lente, setLente] = useState<LenteMapa>('risco');
  const [setorSelecionado, setSetorSelecionado] = useState('');
  const [referencia, setReferencia] = useState<typeof import('../dados/mapaPelotas')>();
  const [erroReferencia, setErroReferencia] = useState(false);
  const [MapaLeaflet, setMapaLeaflet] = useState<FunctionComponent<PropsMapa> | null>(null);
  const [erroMapa, setErroMapa] = useState(false);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    import('./MapaLeaflet').then((m) => setMapaLeaflet(() => m.MapaLeaflet)).catch(() => setErroMapa(true));
    import('../dados/mapaPelotas').then(setReferencia).catch(() => setErroReferencia(true));
  }, []);

  const trocarModo = (m: Modo) => navegar(m === 'setores' ? '/mapa' : `/mapa?modo=${m}`, true);

  function mostrarSetor(id: string) {
    setSetorSelecionado(id);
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

  return (
    <div class="tela">
      <CabecalhoSimples
        titulo="Mapa"
        meta={modo === 'setores' ? 'Pelotas' : `Atualizado às ${hora(mapa.dados.atualizadoEm)}`}
      />

      {/* Padrões de hachura usados pelas áreas de risco (cor + textura, nunca só cor). */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <defs>
          <pattern id="hach-alto" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="10" fill="#F3C7A6" />
            <line x1="0" y1="0" x2="0" y2="10" stroke="#B34700" stroke-width="4" />
          </pattern>
          <pattern id="hach-medio" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#FBE7AE" />
            <circle cx="5" cy="5" r="1.8" fill="#8A6A00" />
          </pattern>
        </defs>
      </svg>

      <main id="conteudo">
        <div class="camadas" role="group" aria-label="Camadas do mapa">
          {MODOS.map(({ id, rotulo, Icone }) => (
            <button key={id} type="button" class="camada" aria-pressed={modo === id} onClick={() => trocarModo(id)}>
              <Icone size={20} aria-hidden="true" />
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

        <div class="mapa">
          {MapaLeaflet ? (
            <MapaLeaflet
              modo={modo}
              base={base}
              lente={lente}
              setorSelecionado={setorSelecionado}
              aoSelecionarSetor={setSetorSelecionado}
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
              {referencia?.legendasPelotas[lente].map(({ cor, texto }) => (
                <li key={texto}>
                  <span class="amostra amostra--setor" style={{ background: cor }} aria-hidden="true" />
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

        <div class="conteudo conteudo--mapa" hidden={modo === 'setores'}>
          <ul class="legenda" aria-label="Legenda do mapa">
            <li>
              <span class="amostra amostra--voce" aria-hidden="true" />
              Você
            </li>
            <li>
              <span class="amostra amostra--abrigo" aria-hidden="true" />
              Abrigo
            </li>
            <li>
              <span class="amostra amostra--alto" aria-hidden="true" />
              Risco alto
            </li>
            <li>
              <span class="amostra amostra--medio" aria-hidden="true" />
              Risco médio
            </li>
            <li>
              <span class="amostra amostra--vento" aria-hidden="true" />
              Vento forte
            </li>
          </ul>

          <p class="sr-only" role="status">
            {modo === 'abrigos'
              ? `Mostrando ${lista.length} abrigos abertos no mapa e na lista.`
              : modo === 'alagamento'
                ? `Mostrando ${mapa.dados.alagamento.length} áreas com risco de alagamento.`
                : 'Mostrando a faixa de ventos fortes.'}
          </p>
          <div>
            {modo === 'abrigos' && (
              <>
                <h2 class="sr-only">Abrigos abertos, do mais perto ao mais longe</h2>
                <ul class="lista-mapa" aria-label="Abrigos abertos">
                  {lista.map(({ a, km, livres }) => (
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
                          <span class={`vagas${livres / a.capacidade < 0.1 ? ' vagas--poucas' : ''}`}>
                            {livres === 0 ? 'Lotado' : `${livres} vagas livres`}
                          </span>
                        </span>
                      </a>
                      {a.id === selecionado && (
                        <DetalheAbrigo lat={a.lat} lng={a.lng} endereco={`${a.endereco} · ${a.bairro}`} />
                      )}
                    </li>
                  ))}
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

            {modo === 'alagamento' && (
              <>
                <h2 class="sr-only">Áreas com risco de alagamento</h2>
                <ul class="lista-mapa" aria-label="Áreas de risco de alagamento">
                  {mapa.dados.alagamento.map((area) => (
                    <li
                      key={area.id}
                      style={{
                        padding: '12px 0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                      }}
                    >
                      <span style={{ fontSize: '16px', fontWeight: 600 }}>{area.nome}</span>
                      <span class={`chip chip--${area.risco}`} style={{ alignSelf: 'center' }}>
                        <span class={`amostra amostra--${area.risco}`} aria-hidden="true" />
                        Risco {area.risco === 'alto' ? 'alto' : 'médio'}
                      </span>
                    </li>
                  ))}
                </ul>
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

function DetalheAbrigo({ lat, lng, endereco }: { lat: number; lng: number; endereco: string }) {
  const rota = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
  return (
    <div style={{ padding: '0 0 12px 36px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <span class="legenda-texto">{endereco}</span>
      <a class="btn btn--medio btn--auto" href={rota} target="_blank" rel="noopener">
        Abrir rota no app de mapas
        <span class="sr-only"> (abre outro aplicativo; precisa de internet)</span>
      </a>
    </div>
  );
}
