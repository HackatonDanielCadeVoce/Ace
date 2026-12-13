import { ChevronRight, Clock, CloudOff, FileText, Info, Map as IconeMapa, MessageCircle, User } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { gravar, ler } from '../armazenamento';
import { BotaoGovBr } from '../components/BotaoGovBr';
import { CartaoClima } from '../components/CartaoClima';
import { CabecalhoInicio, NavInferior } from '../components/Estrutura';
import { IconeLibras } from '../components/IconeLibras';
import { FaixaNivel, ROTULO_NIVEL } from '../components/Nivel';
import { SeletorTema } from '../components/SeletorTema';
import { CENTRAL_LIBRAS } from '../config';
import { useAlertas } from '../dados';
import { hora } from '../lib/formato';
import { emAndamento, pendentes, usePedidos } from '../pedidos';
import { href } from '../rotas';
import { useUsuario } from '../sessao';

/** A01 · Início */
export function Inicio() {
  const alertas = useAlertas();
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

        <CartaoClima />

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
            <ItemAcao caminho="/remessa" Icone={ChevronRight} titulo="Realizar entrega" sub="Informe o código recebido pelo WhatsApp" />
            <ItemAcao
              caminho="/mapa"
              Icone={IconeMapa}
              titulo="Mapa de riscos e abrigos"
              sub="Áreas de risco, abrigos e ventos fortes"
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
            {usuario && (
              <ItemAcao
                caminho="/entrar"
                Icone={User}
                titulo={`Olá, ${usuario.primeiroNome}`}
                sub="Você entrou com gov.br"
              />
            )}
          </ul>
        </nav>

        {!usuario && (
          <section class="cartao govbr-atalho" aria-label="Entrar com gov.br">
            <BotaoGovBr variante="secundario" href={href('/entrar')} />
            <p class="legenda-texto" style={{ textAlign: 'center' }}>
              Opcional · agiliza seus pedidos e o Cadastro Único
            </p>
          </section>
        )}

        <SeletorTema />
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
        <span class="lista-acoes__badge" aria-hidden="true">
          <Icone size={22} class="lista-acoes__icone" />
        </span>
        <span class="lista-acoes__texto">
          <span class="lista-acoes__titulo">{titulo}</span>
          <span class="lista-acoes__sub">{sub}</span>
        </span>
        <ChevronRight size={22} aria-hidden="true" class="lista-acoes__seta" />
      </a>
    </li>
  );
}
