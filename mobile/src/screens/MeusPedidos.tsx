import { Check, CloudOff, FileText, Plus, RefreshCw } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { useOnline } from '../armazenamento';
import { avisar } from '../components/Avisos';
import { CabecalhoSimples, NavInferior } from '../components/Estrutura';
import { linkWhatsApp } from '../config';
import { dia, diaHora } from '../lib/formato';
import { atualizarStatusPedidos, revisarPedidoRejeitado, sincronizarFila, usePedidos } from '../pedidos';
import { href, navegar } from '../rotas';
import type { EtapaPedido, Pedido } from '../tipos';
import { avisarSemNumero } from './Relatar';
import { EntregaPorCodigo } from './Remessa';

/** A09 · Meus pedidos: linha do tempo do pedido atual e pedidos anteriores (lidos do aparelho). */
export function MeusPedidos() {
  const pedidos = usePedidos();
  const online = useOnline();
  const [atualizando, setAtualizando] = useState(false);
  const atuais = pedidos.filter((p) => p.etapa !== 'concluido');
  const anteriores = pedidos.filter((p) => p.etapa === 'concluido');

  useEffect(() => {
    if (online) {
      atualizarStatusPedidos().catch(() => {});
    }
  }, [online]);

  async function atualizarAgora() {
    setAtualizando(true);
    const enviados = await sincronizarFila();
    const atualizados = await atualizarStatusPedidos();
    setAtualizando(false);
    if (enviados > 0 || atualizados > 0) {
      avisar('Andamento dos pedidos atualizado.');
    } else if (!online) {
      avisar('Sem internet agora. Mostrando o último andamento salvo.');
    } else {
      avisar('Nenhuma nova atualização nos pedidos até o momento.');
    }
  }

  return (
    <div class="tela tela--cinza">
      <CabecalhoSimples titulo="Meus pedidos" />
      <main id="conteudo" class="conteudo conteudo--compacto">
        <EntregaPorCodigo cidadao />
        {pedidos.some((p) => !p.exemplo) && (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              class="btn btn--sec btn--medio btn--auto"
              onClick={atualizarAgora}
              disabled={atualizando || !online}
            >
              <RefreshCw size={18} aria-hidden="true" class={atualizando ? 'girando' : undefined} />
              {atualizando ? 'Atualizando…' : 'Atualizar andamento'}
            </button>
          </div>
        )}
        {atuais.length === 0 && (
          <section class="cartao vazio">
            <FileText size={32} aria-hidden="true" />
            <p style={{ color: 'var(--tinta)', fontWeight: 700 }}>Nenhum pedido em andamento.</p>
            <p>Quando você pedir um laudo, o andamento aparece aqui, mesmo sem internet.</p>
          </section>
        )}
        {atuais.map((p) => (
          <CartaoPedido key={p.id} pedido={p} />
        ))}

        {anteriores.length > 0 && (
          <section aria-labelledby="t-anteriores" class="secao" style={{ gap: '8px' }}>
            <h2 id="t-anteriores" class="titulo-secao" style={{ fontSize: '18px' }}>
              Pedidos anteriores
            </h2>
            <ul class="secao" style={{ gap: '8px' }}>
              {anteriores.map((p) => (
                <li
                  key={p.id}
                  class="cartao"
                  style={{
                    padding: '14px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '16px', fontWeight: 700, lineHeight: 1.3 }}>{p.titulo}</span>
                    <span class="num legenda-texto">
                      {p.protocolo} · {dia(p.criadoEm)}
                    </span>
                  </div>
                  <span class="chip chip--sucesso" style={{ alignSelf: 'center' }}>
                    <Check size={16} aria-hidden="true" />
                    Concluído
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <a class="btn btn--sec" href={href('/laudo/1')} style={{ minHeight: '48px' }}>
          <Plus size={22} aria-hidden="true" />
          Fazer novo pedido de laudo
        </a>
      </main>
      <NavInferior atual="pedidos" />
    </div>
  );
}

const ETAPAS: { id: EtapaPedido; titulo: string }[] = [
  { id: 'recebido', titulo: 'Pedido recebido' },
  { id: 'em_analise', titulo: 'Em análise' },
  { id: 'vistoria', titulo: 'Vistoria na moradia' },
  { id: 'laudo_emitido', titulo: 'Laudo emitido' },
];

const ROTULO_ETAPA: Record<EtapaPedido, string> = {
  recebido: 'Recebido',
  em_analise: 'Em análise',
  vistoria: 'Vistoria',
  laudo_emitido: 'Laudo emitido',
  concluido: 'Concluído',
};

function CartaoPedido({ pedido: p }: { pedido: Pedido }) {
  const online = useOnline();
  const [tentando, setTentando] = useState(false);
  const naFila = p.estado !== 'enviado';
  const indiceAtual = naFila ? -1 : ETAPAS.findIndex((e) => e.id === p.etapa);
  const tituloId = `t-pedido-${p.id}`;

  async function tentarAgora() {
    setTentando(true);
    const n = await sincronizarFila();
    setTentando(false);
    avisar(n > 0 ? 'Pedido enviado para a Defesa Civil.' : 'O envio ainda não foi confirmado. Confira o estado do pedido.');
  }

  function falar() {
    const link = linkWhatsApp(`Olá, quero falar sobre o pedido ${p.protocolo}.`);
    if (link) window.open(link, '_blank', 'noopener');
    else avisarSemNumero();
  }

  return (
    <section
      aria-labelledby={tituloId}
      class="cartao"
      style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <h2 id={tituloId} style={{ fontSize: '18px', fontWeight: 700 }}>
            {p.titulo}
          </h2>
          <span class="num legenda-texto" style={{ fontSize: '15px' }}>
            {p.protocolo}
            {p.endereco.bairro ? ` · ${p.endereco.bairro}` : ''}
          </span>
        </div>
        {naFila ? (
          <span class="chip chip--pendente">
            <CloudOff size={16} aria-hidden="true" />
            {p.estado === 'enviando' ? 'Enviando' : p.estado === 'rejeitado' ? 'Revisar dados' : 'Na fila'}
          </span>
        ) : (
          <span class="chip chip--info">{ROTULO_ETAPA[p.etapa]}</span>
        )}
      </div>

      {p.estado === 'rejeitado' && (
        <div class="aviso-info aviso-info--neutro secao">
          <p>{p.erroEnvio}</p>
          <button type="button" class="btn btn--sec btn--medio" onClick={() => {
            try {
              if (revisarPedidoRejeitado(p)) navegar('/laudo/1');
            } catch (e) {
              avisar(e instanceof Error ? e.message : 'Não foi possível abrir o rascunho.');
            }
          }}>Revisar pedido</button>
        </div>
      )}
      {naFila && p.estado !== 'rejeitado' && (
        <div class="aviso-info aviso-info--neutro" style={{ flexDirection: 'column', gap: '8px' }}>
          <p>
            <strong>{online ? 'Aguardando envio.' : 'Aguardando conexão.'}</strong> Salvo no celular em {diaHora(p.criadoEm)}.
          </p>
          <button
            type="button"
            class="btn btn--sec btn--medio btn--auto"
            onClick={tentarAgora}
            disabled={tentando || !online}
          >
            <RefreshCw size={20} aria-hidden="true" />
            {tentando ? 'Enviando…' : online ? 'Enviar agora' : 'Sem internet agora'}
          </button>
        </div>
      )}

      <ol aria-label="Etapas do pedido" class="linha-tempo">
        {ETAPAS.map((e, i) => {
          const feito = i < indiceAtual;
          const atual = i === indiceAtual;
          const ultimo = i === ETAPAS.length - 1;
          const desc =
            e.id === 'recebido' && p.enviadoEm
              ? diaHora(p.enviadoEm)
              : atual && p.etapaDesde
                ? `Desde ${diaHora(p.etapaDesde)}`
                : e.id === 'vistoria' && !feito
                  ? 'A combinar pelo WhatsApp'
                  : '';
          return (
            <li key={e.id}>
              <span class="linha-tempo__marca">
                <span
                  class={`linha-tempo__ponto${feito ? ' linha-tempo__ponto--feito' : atual ? ' linha-tempo__ponto--atual' : ''}`}
                  aria-hidden="true"
                >
                  {feito && <Check size={16} stroke-width={3} />}
                </span>
                {!ultimo && (
                  <span class={`linha-tempo__traco${feito ? ' linha-tempo__traco--feito' : ''}`} aria-hidden="true" />
                )}
              </span>
              <span class="linha-tempo__texto">
                <span class="sr-only">{feito ? 'Concluído: ' : atual ? 'Etapa atual: ' : 'Próxima etapa: '}</span>
                <span class={`linha-tempo__titulo${feito || atual ? '' : ' linha-tempo__titulo--futuro'}`}>
                  {e.titulo}
                </span>
                {desc && <span class="linha-tempo__desc">{desc}</span>}
              </span>
            </li>
          );
        })}
      </ol>

      <button type="button" onClick={falar} class="link-botao">
        Falar com a Defesa Civil sobre este pedido
      </button>
    </section>
  );
}
