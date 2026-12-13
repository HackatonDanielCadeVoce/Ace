import type { ComponentChildren } from 'preact';
import { ChevronLeft, CloudOff, FileText, House, Map as IconeMapa, Phone } from 'lucide-preact';
import { useOnline } from '../armazenamento';
import { hora } from '../lib/formato';
import { href } from '../rotas';
import { TELEFONES } from '../config';
import { useAlertas } from '../dados';

/** Cabeçalho da tela inicial: marca + botão 199. */
export function CabecalhoInicio() {
  return (
    <header class="cab">
      <div class="cab__linha">
        <div class="cab__marca">
          <img class="cab__logo-municipal" src={`${import.meta.env.BASE_URL}identity/pelotas.svg`} alt="Governo de Pelotas" width={110} height={34} />
          <div class="cab__identidade">
            <span class="cab__marca-nome">NEXO</span>
            <span class="cab__marca-sub">Defesa Civil de Pelotas</span>
          </div>
        </div>
        <div class="cab__direita">
          <span class="cab__motivo" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <a class="cab__ligar" href={`tel:${TELEFONES.defesaCivil}`} aria-label="Ligar para a Defesa Civil, 199">
            <Phone size={20} aria-hidden="true" />
            199
          </a>
        </div>
      </div>
      <IndicadorConexao />
    </header>
  );
}

/** Cabeçalho com título da tela e informação à direita (Mapa, Meus pedidos). */
export function CabecalhoSimples({ titulo, meta }: { titulo: string; meta?: ComponentChildren }) {
  return (
    <header class="cab">
      <div class="cab__linha" style={{ paddingRight: 'var(--margem)' }}>
        <h1 class="cab__titulo" tabIndex={-1} data-foco>
          {titulo}
        </h1>
        {meta && <span class="cab__meta">{meta}</span>}
      </div>
      <IndicadorConexao />
    </header>
  );
}

/** Cabeçalho com voltar (ícone) + título, e barra de etapas opcional. */
export function CabecalhoVoltar({
  titulo,
  voltarPara,
  meta,
  etapa,
}: {
  titulo: string;
  voltarPara: string;
  meta?: ComponentChildren;
  etapa?: { atual: number; total: number };
}) {
  return (
    <header class="cab">
      <div class="cab__linha cab__linha--voltar">
        <a class="cab__voltar" href={href(voltarPara)} aria-label="Voltar">
          <ChevronLeft size={26} aria-hidden="true" />
        </a>
        <h1 class="cab__titulo" tabIndex={-1} data-foco>
          {titulo}
          {etapa && (
            <span class="sr-only">
              , etapa {etapa.atual} de {etapa.total}
            </span>
          )}
        </h1>
        {meta && <span class="cab__meta">{meta}</span>}
        {etapa && (
          <span class="cab__meta" aria-hidden="true">
            Etapa {etapa.atual} de {etapa.total}
          </span>
        )}
      </div>
      {etapa && (
        <div
          class="progresso"
          role="progressbar"
          aria-label="Progresso do pedido"
          aria-valuemin={1}
          aria-valuemax={etapa.total}
          aria-valuenow={etapa.atual}
          aria-valuetext={`Etapa ${etapa.atual} de ${etapa.total}`}
        >
          <div class="progresso__barra" style={{ width: `${Math.round((etapa.atual / etapa.total) * 100)}%` }} />
        </div>
      )}
      <IndicadorConexao />
    </header>
  );
}

type Aba = 'inicio' | 'mapa' | 'pedidos';

/** Navegação inferior: sempre ícone + texto. */
export function NavInferior({ atual }: { atual: Aba }) {
  const itens: { id: Aba; rotulo: string; caminho: string; Icone: typeof House }[] = [
    { id: 'inicio', rotulo: 'Início', caminho: '/', Icone: House },
    { id: 'mapa', rotulo: 'Mapa', caminho: '/mapa', Icone: IconeMapa },
    { id: 'pedidos', rotulo: 'Meus pedidos', caminho: '/pedidos', Icone: FileText },
  ];
  return (
    <nav class="nav-inferior" aria-label="Navegação principal">
      {itens.map(({ id, rotulo, caminho, Icone }) => (
        <a key={id} href={href(caminho)} aria-current={id === atual ? 'page' : undefined}>
          <Icone size={24} aria-hidden="true" />
          {rotulo}
        </a>
      ))}
    </nav>
  );
}

/** "Sem internet · mostrando dados de 14h32", fixo abaixo do cabeçalho enquanto offline. */
export function IndicadorConexao() {
  const online = useOnline();
  const alertas = useAlertas();
  if (online) return null;
  const dadosDe = alertas.dados[0]?.atualizadoEm ?? alertas.salvoEm;
  return (
    <div class="conexao" role="status">
      <CloudOff size={20} aria-hidden="true" />
      <span>Sem internet{dadosDe ? <> · mostrando dados de {hora(dadosDe)}</> : null}</span>
    </div>
  );
}

/** Botões grandes de 199 e 193, na cor institucional. */
export function BotoesLigar() {
  const botoes = [
    { numero: TELEFONES.defesaCivil, nome: 'Defesa Civil' },
    { numero: TELEFONES.bombeiros, nome: 'Bombeiros' },
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
      {botoes.map((b) => (
        <a key={b.numero} class="ligar" href={`tel:${b.numero}`}>
          <span class="sr-only">Ligar para </span>
          <span class="ligar__icone" aria-hidden="true">
            <Phone size={20} />
          </span>
          <span class="ligar__texto">
            <span class="ligar__numero">{b.numero}</span>
            <span class="sr-only">, </span>
            <span class="ligar__nome">{b.nome}</span>
          </span>
        </a>
      ))}
    </div>
  );
}
