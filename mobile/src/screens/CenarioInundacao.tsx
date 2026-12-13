import { Check, ChevronRight, Info, Layers, Route, Waves, X } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cenarioPelotas as cenarioReferencia, coresDaAgua, textoDaVia, type CamadaCenario, type CamadasCenario } from '../dados/cenarioMapa';
import { setoresPelotas } from '../dados/mapaPelotas';

const numero = new Intl.NumberFormat('pt-BR');
const legendaAgua = [
  { cor: coresDaAgua.rasa, texto: 'Menos de 45 cm' },
  { cor: coresDaAgua.media, texto: 'De 45 a 109 cm' },
  { cor: coresDaAgua.profunda, texto: '110 cm ou mais' },
  { cor: coresDaAgua.pluvial, texto: 'Água acumulada pela chuva' },
];
const controles: { id: CamadaCenario; nome: string; Icone: typeof Waves }[] = [
  { id: 'agua', nome: 'Água', Icone: Waves },
  { id: 'areas', nome: 'Áreas', Icone: Layers },
  { id: 'acessos', nome: 'Acessos', Icone: Route },
];
const nomesDasAreas = new Map(setoresPelotas.map((setor) => [setor.id, setor.short_name]));
const nomeDaArea = (id: string) => nomesDasAreas.get(id) ?? id;

type Ordem = 'prioridade' | 'nome' | 'pessoas';
type Area = (typeof cenarioReferencia.areas)[number];

function frequenciaDaArea(area: Area) {
  return `Inundada em ${Math.round(area.frequencia * 100)}% dos cenários`;
}

export function ContextoCenario({ cenarioPelotas = cenarioReferencia }: { cenarioPelotas?: typeof cenarioReferencia }) {
  const { parametros } = cenarioPelotas;
  return (
    <div class="mapa-cenario-contexto">
      <Info size={20} aria-hidden="true" />
      <div>
        <strong>Cenário em exibição</strong>
        <p>{parametros.horizon_hours} h · {parametros.rain_24h_mm} mm de chuva · Vento de {parametros.wind_sse_kmh} km/h</p>
      </div>
    </div>
  );
}

export function CenarioInundacao({
  cenarioPelotas = cenarioReferencia,
  selecionada,
  mostrarArea,
  limparArea,
  camadas,
  alternarCamada,
}: {
  cenarioPelotas?: typeof cenarioReferencia;
  selecionada: string;
  mostrarArea: (id: string) => void;
  limparArea: () => void;
  camadas: CamadasCenario;
  alternarCamada: (id: CamadaCenario) => void;
}) {
  const [ordem, setOrdem] = useState<Ordem>('prioridade');
  const { parametros, resumo, vias, isoladas, areas } = cenarioPelotas;
  const viasAfetadas = vias.filter((via) => via.situacao !== 'open');
  const areaAtiva = areas.find((area) => area.id === selecionada);
  const lista = [...areas];
  if (ordem === 'nome') lista.sort((a, b) => nomeDaArea(a.id).localeCompare(nomeDaArea(b.id), 'pt-BR'));
  if (ordem === 'pessoas') lista.sort((a, b) => b.expostos - a.expostos);

  return (
    <div class="conteudo conteudo--mapa mapa-cenario-painel">
      <section class="mapa-cenario-camadas" aria-labelledby="camadas-cenario-titulo">
        <h2 id="camadas-cenario-titulo" class="sr-only">Camadas e legenda da simulação</h2>
        <div class="mapa-cenario-controles" role="group" aria-label="Camadas da simulação">
          {controles.map(({ id, nome, Icone }) => (
            <button
              key={id}
              class="mapa-cenario-controle"
              type="button"
              aria-pressed={camadas[id]}
              aria-controls="mapa-pelotas"
              onClick={() => alternarCamada(id)}
            >
              {camadas[id] ? <Check size={18} aria-hidden="true" /> : <Icone size={18} aria-hidden="true" />}
              {nome}
            </button>
          ))}
        </div>
        {camadas.agua && (
          <ul class="legenda mapa-cenario-legenda" aria-label="Profundidade aproximada da água">
            {legendaAgua.map(({ cor, texto }) => (
              <li key={texto}>
                <span class="amostra amostra--setor" style={{ background: cor }} aria-hidden="true" />{texto}
              </li>
            ))}
          </ul>
        )}
        {(camadas.areas || camadas.acessos) && (
          <ul class="legenda mapa-cenario-legenda" aria-label="Áreas e acessos no mapa">
            {camadas.areas && <li><span class="amostra amostra--hachura" aria-hidden="true" />Área avaliada</li>}
            {camadas.acessos && (
              <>
                <li><span class="amostra amostra--via-dificil" aria-hidden="true" />Acesso difícil</li>
                <li><span class="amostra amostra--via-bloqueada" aria-hidden="true" />Possível bloqueio</li>
              </>
            )}
          </ul>
        )}
        {!camadas.agua && !camadas.areas && !camadas.acessos && (
          <p class="legenda-texto">Selecione uma camada para exibir os dados no mapa.</p>
        )}
      </section>

      <p class="sr-only" role="status">
        {areaAtiva ? `${nomeDaArea(areaAtiva.id)}. ${frequenciaDaArea(areaAtiva)}.` : ''}
      </p>
      {areaAtiva && (
        <section class="cartao mapa-cenario-selecao" aria-label="Área selecionada">
          <h3>{nomeDaArea(areaAtiva.id)}</h3>
          <p>{frequenciaDaArea(areaAtiva)}. {numero.format(areaAtiva.expostos)} pessoas possivelmente atingidas.</p>
          {areaAtiva.isolada && <p>O local pode ficar isolado neste cenário.</p>}
          <button type="button" class="mapa-limpar-area" onClick={limparArea}>
            <X size={20} aria-hidden="true" />Limpar seleção
          </button>
        </section>
      )}

      <section class="secao" aria-labelledby="resumo-cenario-titulo">
        <h2 id="resumo-cenario-titulo" class="titulo-secao">Simulação de inundação</h2>
        <dl class="cartao mapa-cenario-resumo">
          <div>
            <dt>Pessoas possivelmente atingidas <span>Estimativa central</span></dt>
            <dd>{numero.format(resumo.expostos_p50)}</dd>
          </div>
          <div>
            <dt>Área com água</dt>
            <dd>{numero.format(resumo.area_km2)} km²</dd>
          </div>
          <div>
            <dt>Maior profundidade</dt>
            <dd>{numero.format(resumo.profundidade_max_m)} m</dd>
          </div>
          <div>
            <dt>Locais que podem ficar isolados</dt>
            <dd>{isoladas.length}</dd>
          </div>
        </dl>
      </section>

      <details class="cartao mapa-cenario-detalhes">
        <summary>Como ler a simulação</summary>
        <p>
          O modelo Minuano calculou {parametros.n_scenarios} cenários. A faixa central foi de {numero.format(resumo.expostos_p10)}
          {' '}a {numero.format(resumo.expostos_p90)} pessoas possivelmente atingidas.
        </p>
        <p>Consulte os avisos da Defesa Civil para saber a situação atual.</p>
      </details>

      <details class="cartao mapa-cenario-detalhes">
        <summary>Acessos afetados na simulação</summary>
        <h3>Locais que podem ficar isolados</h3>
        <ul class="mapa-cenario-isoladas">{isoladas.map((nome) => <li key={nome}>{nome}</li>)}</ul>
        <h3>Trechos com possíveis problemas</h3>
        <ul class="lista-mapa">
          {viasAfetadas.map((via) => (
            <li key={via.id} class="lista-mapa__item">
              <span class={`amostra amostra--via-${via.situacao === 'blocked' ? 'bloqueada' : 'dificil'}`} aria-hidden="true" />
              <span class="lista-mapa__nome"><strong>{via.nome}</strong><span>{textoDaVia(via.situacao)}</span></span>
            </li>
          ))}
        </ul>
      </details>

      <section class="secao" aria-labelledby="areas-cenario-titulo">
        <h2 id="areas-cenario-titulo" class="titulo-secao">Resultados por área</h2>
        <label class="mapa-cenario-ordenar">
          Ordenar áreas
          <select value={ordem} onChange={(evento) => setOrdem(evento.currentTarget.value as Ordem)}>
            <option value="prioridade">Prioridade na simulação</option>
            <option value="nome">Nome do local</option>
            <option value="pessoas">Pessoas possivelmente atingidas</option>
          </select>
        </label>
        <ul class="cartao lista-mapa" aria-label="Áreas na simulação de inundação">
          {lista.map((area) => (
            <li key={area.id}>
              <button
                type="button"
                class={`lista-mapa__item lista-mapa__setor${selecionada === area.id ? ' lista-mapa__item--selecionado' : ''}`}
                aria-pressed={selecionada === area.id}
                aria-controls="mapa-pelotas"
                onClick={() => mostrarArea(area.id)}
              >
                <span class="lista-mapa__nome">
                  <strong>{nomeDaArea(area.id)}</strong>
                  <span>{frequenciaDaArea(area)}</span>
                  <span>{numero.format(area.expostos)} pessoas possivelmente atingidas{area.isolada && ' · Pode ficar isolada'}</span>
                </span>
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
