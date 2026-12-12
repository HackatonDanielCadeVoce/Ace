import { ChevronRight, Clock, CloudOff, FileText, Info, Map as IconeMapa, MessageCircle, User } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { gravar, ler } from '../armazenamento';
import { CabecalhoInicio, NavInferior } from '../components/Estrutura';
import { IconeLibras } from '../components/IconeLibras';
import { FaixaNivel, ROTULO_NIVEL } from '../components/Nivel';
import { CENTRAL_LIBRAS } from '../config';
import { useAlertas, usePrevisao } from '../dados';
import { hora } from '../lib/formato';
import { emAndamento, pendentes, usePedidos } from '../pedidos';
import { href } from '../rotas';
import { useUsuario } from '../sessao';

/** A01 · Início */
export function Inicio() {
  const alertas = useAlertas();
  const previsao = usePrevisao();
  const pedidos = usePedidos();
  const usuario = useUsuario();
  const alerta = alertas.dados[0];
  const naFila = pendentes(pedidos).length;
  const andamento = emAndamento(pedidos).length;

  // Alerta novo (que a pessoa ainda não viu) é anunciado uma vez pelo leitor de tela.
  const [anunciar, setAnunciar] = useState<string | null>(null);
  useEffect(() => {
    if (alerta && ler<string>('alerta-anunciado', '') !== alerta.id) {
      setAnunciar(`${ROTULO_NIVEL[alerta.nivel]}: ${alerta.titulo}. ${alerta.resumo}.`);
      gravar('alerta-anunciado', alerta.id);
    }
  }, [alerta?.id]);

  const textoPedidos =
    andamento === 0
      ? 'Nenhum pedido em andamento'
      : andamento === 1
        ? '1 pedido em andamento'
        : `${andamento} pedidos em andamento`;

  return (
    <div class="tela tela--cinza">
      <CabecalhoInicio />
      <main id="conteudo" class="conteudo conteudo--compacto" tabIndex={-1}>
        <h1 class="sr-only" tabIndex={-1} data-foco>
          Início
        </h1>
        {anunciar && (
          <p class="sr-only" role="alert">
            {anunciar}
          </p>
        )}

        {alerta ? (
          <a class="cartao cartao-alerta" href={href('/alerta')}>
            <FaixaNivel nivel={alerta.nivel} texto={`${ROTULO_NIVEL[alerta.nivel]} · Defesa Civil`} />
            <span class="cartao-alerta__corpo">
              <span class="cartao-alerta__titulo">{alerta.titulo}</span>
              <span class="cartao-alerta__resumo">{alerta.resumo}</span>
              <span class="cartao-alerta__acao">
                Veja o que fazer
                <ChevronRight size={24} aria-hidden="true" />
              </span>
            </span>
          </a>
        ) : (
          <section class="cartao vazio" aria-label="Alertas">
            <Info size={32} aria-hidden="true" />
            <p style={{ color: 'var(--tinta)', fontWeight: 700 }}>Nenhum alerta para Pelotas agora.</p>
            <p>Atualizado às {hora(alertas.salvoEm)}. Em emergência, ligue 199.</p>
          </section>
        )}

        <section class="previsao secao" aria-labelledby="t-previsao" style={{ padding: '0 4px', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
            <h2 id="t-previsao" style={{ fontSize: '17px', fontWeight: 700 }}>
              Previsão
            </h2>
            <span class="legenda-texto">Atualizado às {hora(previsao.dados.atualizadoEm)}</span>
          </div>
          <dl>
            {previsao.dados.itens.map((i) => (
              <div key={i.rotulo}>
                <dt>{i.rotulo}</dt>
                <dd>{i.valor}</dd>
              </div>
            ))}
          </dl>
        </section>

        {naFila > 0 && (
          <a class="aviso-info aviso-info--neutro cartao" href={href('/pedidos')} style={{ textDecoration: 'none' }}>
            <CloudOff size={20} aria-hidden="true" style={{ color: 'var(--pendente)' }} />
            <span style={{ flex: 1 }}>
              <strong>{naFila === 1 ? '1 pedido aguardando conexão' : `${naFila} pedidos aguardando conexão`}</strong>
              <br />
              Ele será enviado sozinho quando a internet voltar.
            </span>
          </a>
        )}

        <nav aria-label="O que você pode fazer">
          <ul class="cartao lista-acoes">
            <ItemAcao
              caminho="/mapa"
              Icone={IconeMapa}
              titulo="Mapa de riscos e abrigos"
              sub="Abrigos, alagamento e ventos fortes"
            />
            <ItemAcao
              caminho="/relatar"
              Icone={MessageCircle}
              titulo="Relatar perda ou dano"
              sub="Pelo WhatsApp da Defesa Civil"
            />
            <ItemAcao
              caminho="/laudo/1"
              Icone={FileText}
              titulo="Pedir laudo da moradia"
              sub="Para programas habitacionais"
            />
            <ItemAcao
              caminho={CENTRAL_LIBRAS.whatsapp}
              externo
              Icone={IconeLibras}
              titulo="Falar com a Central de Libras"
              sub={`WhatsApp · ${CENTRAL_LIBRAS.telefone} · abre em outra janela`}
            />
            <ItemAcao caminho="/pedidos" Icone={Clock} titulo="Acompanhar meus pedidos" sub={textoPedidos} />
            {usuario ? (
              <ItemAcao
                caminho="/entrar"
                Icone={User}
                titulo={`Olá, ${usuario.primeiroNome}`}
                sub="Você entrou com gov.br"
              />
            ) : (
              <ItemAcao
                caminho="/entrar"
                Icone={User}
                titulo="Entrar com gov.br"
                sub="Opcional · agiliza seus pedidos"
              />
            )}
          </ul>
        </nav>
      </main>
      <NavInferior atual="inicio" />
    </div>
  );
}

function ItemAcao({
  caminho,
  externo = false,
  Icone,
  titulo,
  sub,
}: {
  caminho: string;
  externo?: boolean;
  Icone: typeof IconeMapa;
  titulo: string;
  sub: string;
}) {
  return (
    <li>
      <a href={externo ? caminho : href(caminho)} target={externo ? '_blank' : undefined} rel={externo ? 'noopener noreferrer' : undefined}>
        <Icone size={24} aria-hidden="true" class="lista-acoes__icone" />
        <span class="lista-acoes__texto">
          <span class="lista-acoes__titulo">{titulo}</span>
          <span class="lista-acoes__sub">{sub}</span>
        </span>
        <ChevronRight size={22} aria-hidden="true" class="lista-acoes__seta" />
      </a>
    </li>
  );
}
