import { cenarioPelotas, corDaVia, coresDaAgua, textoDaVia } from '../dados/cenarioMapa';
import { setoresPelotas } from '../dados/mapaPelotas';

const numero = new Intl.NumberFormat('pt-BR');
const legendaAgua = [
  { cor: coresDaAgua.rasa, texto: 'Menos de 45 cm' },
  { cor: coresDaAgua.media, texto: '45 cm a menos de 1,1 m' },
  { cor: coresDaAgua.profunda, texto: '1,1 m ou mais' },
  { cor: coresDaAgua.pluvial, texto: 'Água acumulada pela chuva' },
];

export function CenarioInundacao({
  selecionada,
  mostrarArea,
}: {
  selecionada: string;
  mostrarArea: (id: string) => void;
}) {
  const { parametros, resumo, vias, isoladas, areas } = cenarioPelotas;
  const viasAfetadas = vias.filter((via) => via.situacao !== 'open');

  return (
    <div class="conteudo conteudo--mapa">
      <h2 class="titulo-secao">Simulação de inundação</h2>
      <p class="legenda-texto">
        Cenário de referência do modelo NEXO para {parametros.horizon_hours} horas, com {parametros.rain_24h_mm} mm de chuva
        e vento de {parametros.wind_sse_kmh} km/h. Para a situação de agora, acompanhe os avisos da Defesa Civil.
      </p>
      <dl class="mapa-cenario-resumo">
        <div>
          <dt>Pessoas possivelmente atingidas</dt>
          <dd>{numero.format(resumo.expostos_p50)}<span>Estimativa central</span></dd>
        </div>
        <div>
          <dt>Área com água na simulação</dt>
          <dd>{numero.format(resumo.area_km2)} km²</dd>
        </div>
        <div>
          <dt>Maior profundidade simulada</dt>
          <dd>{numero.format(resumo.profundidade_max_m)} m</dd>
        </div>
        <div>
          <dt>Locais que podem ficar isolados</dt>
          <dd>{isoladas.length}</dd>
        </div>
      </dl>

      <details class="mapa-cenario-detalhes">
        <summary>Como ler a simulação</summary>
        <p>
          Em {parametros.n_scenarios} simulações, a faixa central estimada foi de {numero.format(resumo.expostos_p10)} a{' '}
          {numero.format(resumo.expostos_p90)} pessoas possivelmente atingidas.
        </p>
        <p>As manchas azuis e roxas mostram onde o modelo encontrou água neste cenário.</p>
        <ul class="legenda" aria-label="Profundidade aproximada da água">
          {legendaAgua.map(({ cor, texto }) => (
            <li key={texto}><span class="amostra amostra--setor" style={{ background: cor }} aria-hidden="true" />{texto}</li>
          ))}
        </ul>
        <p>As áreas verdes aparecem inundadas em menos simulações. As vermelhas aparecem em mais simulações.</p>
      </details>

      <details class="mapa-cenario-detalhes">
        <summary>Acessos afetados na simulação</summary>
        <h3>Locais que podem ficar isolados</h3>
        <ul>{isoladas.map((nome) => <li key={nome}>{nome}</li>)}</ul>
        <h3>Trechos destacados no mapa</h3>
        <ul class="lista-mapa">
          {viasAfetadas.map((via) => (
            <li key={via.id} class="lista-mapa__item">
              <span class="amostra amostra--setor" style={{ background: corDaVia(via.situacao) }} aria-hidden="true" />
              <span class="lista-mapa__nome"><strong>{via.nome}</strong><span>{textoDaVia(via.situacao)}</span></span>
            </li>
          ))}
        </ul>
      </details>

      <h3>Resultados por área</h3>
      <ul class="lista-mapa" aria-label="Áreas na simulação de inundação">
        {areas.map((area) => (
          <li key={area.id}>
            <button
              type="button"
              class={`lista-mapa__item lista-mapa__setor${selecionada === area.id ? ' lista-mapa__item--selecionado' : ''}`}
              aria-pressed={selecionada === area.id}
              aria-controls="mapa-pelotas"
              onClick={() => mostrarArea(area.id)}
            >
              <span class="lista-mapa__nome">
                <strong>{setoresPelotas.find((setor) => setor.id === area.id)?.short_name ?? area.id}</strong>
                <span>Inundada em {Math.round(area.frequencia * 100)}% das simulações</span>
                <span>{numero.format(area.expostos)} pessoas possivelmente atingidas{area.isolada && ' · Pode ficar isolada'}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
