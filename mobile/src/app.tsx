import { useEffect, useRef } from 'preact/hooks';
import { avisar, Avisos } from './components/Avisos';
import { atualizarDados } from './dados';
import { sincronizarFila } from './pedidos';
import { useRota } from './rotas';
import { Alerta } from './screens/Alerta';
import { CadUnico, Entrar } from './screens/Conta';
import { Inicio } from './screens/Inicio';
import { LaudoDados, LaudoEnviado, LaudoRevisar, LaudoSituacao } from './screens/Laudo';
import { Mapa } from './screens/Mapa';
import { MeusPedidos } from './screens/MeusPedidos';
import { Relatar } from './screens/Relatar';

const TITULOS: Record<string, string> = {
  '/': 'Início',
  '/alerta': 'Alerta',
  '/mapa': 'Mapa de riscos e abrigos',
  '/relatar': 'Relatar perda ou dano',
  '/laudo/1': 'Pedir laudo, etapa 1 de 3',
  '/laudo/2': 'Pedir laudo, etapa 2 de 3',
  '/laudo/3': 'Pedir laudo, etapa 3 de 3',
  '/laudo/enviado': 'Pedido de laudo',
  '/pedidos': 'Meus pedidos',
  '/entrar': 'Entrar com gov.br',
  '/cadunico': 'Cadastro Único',
};

export function App() {
  const rota = useRota();
  const primeira = useRef(true);

  // Atualiza os dados e envia a fila ao abrir e sempre que a internet voltar.
  useEffect(() => {
    const sincronizar = async () => {
      await atualizarDados();
      const n = await sincronizarFila();
      if (n > 0)
        avisar(
          n === 1 ? 'A internet voltou. Seu pedido foi enviado.' : `A internet voltou. ${n} pedidos foram enviados.`,
        );
    };
    sincronizar();
    window.addEventListener('online', sincronizar);
    return () => window.removeEventListener('online', sincronizar);
  }, []);

  // Ao trocar de tela: título da aba, rolagem para o topo e foco no título (leitor de tela).
  useEffect(() => {
    document.title = `${TITULOS[rota.caminho] ?? 'NEXO'} · NEXO Defesa Civil de Pelotas`;
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      const alvo =
        document.querySelector<HTMLElement>('[data-foco-principal]') ??
        document.querySelector<HTMLElement>('[data-foco]');
      alvo?.focus({ preventScroll: true });
    });
  }, [rota.caminho]);

  return (
    <>
      <a class="pular" href="#conteudo" onClick={pularParaConteudo}>
        Pular para o conteúdo
      </a>
      <Tela caminho={rota.caminho} rota={rota} />
      <Avisos />
    </>
  );
}

function pularParaConteudo(e: Event) {
  // O hash é usado pelo roteador: move o foco sem trocar de rota.
  e.preventDefault();
  const el = document.getElementById('conteudo');
  if (el) {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus();
  }
}

function Tela({ caminho, rota }: { caminho: string; rota: ReturnType<typeof useRota> }) {
  switch (caminho) {
    case '/':
      return <Inicio />;
    case '/alerta':
      return <Alerta />;
    case '/mapa':
      return <Mapa rota={rota} />;
    case '/relatar':
      return <Relatar />;
    case '/laudo/1':
      return <LaudoSituacao />;
    case '/laudo/2':
      return <LaudoDados />;
    case '/laudo/3':
      return <LaudoRevisar />;
    case '/laudo/enviado':
      return <LaudoEnviado rota={rota} />;
    case '/pedidos':
      return <MeusPedidos />;
    case '/entrar':
      return <Entrar rota={rota} />;
    case '/cadunico':
      return <CadUnico rota={rota} />;
    default:
      return <Inicio />;
  }
}
