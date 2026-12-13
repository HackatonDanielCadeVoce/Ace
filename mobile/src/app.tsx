import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { avisar, Avisos } from './components/Avisos';
import { atualizarDados } from './dados';
import { iniciarIntegracaoNativa } from './lib/nativo';
import { aoMudarConexao, iniciarMonitorConexao } from './lib/rede';
import { iniciarTema } from './lib/tema';
import { atualizarStatusPedidos, sincronizarFila } from './pedidos';
import { useRota } from './rotas';
import { Alerta } from './screens/Alerta';
import { acompanhar } from './lib/acompanhar';
import { Guias } from './components/TirinhasDefesaCivil';
import { Inicio } from './screens/Inicio';
import { LaudoDados, LaudoEnviado, LaudoRevisar, LaudoSituacao } from './screens/Laudo';
import { Mapa } from './screens/Mapa';
import { MeusPedidos } from './screens/MeusPedidos';
import { Relatar } from './screens/Relatar';
import { Remessa } from './screens/Remessa';

const TITULOS: Record<string, string> = {
  '/remessa': 'Realizar entrega',
  '/': 'Início',
  '/alerta': 'Alerta',
  '/guias': 'Guias de proteção',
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
    iniciarTema();
    const pararGps = acompanhar();
    iniciarMonitorConexao();
    const sincronizar = async () => {
      void atualizarDados();
      const n = await sincronizarFila();
      await atualizarStatusPedidos();
      if (n > 0)
        avisar(
          n === 1 ? 'Seu pedido foi enviado.' : `${n} pedidos foram enviados.`,
        );
    };
    const pararNativo = iniciarIntegracaoNativa(sincronizar);
    sincronizar();
    const pararRede = aoMudarConexao((online) => {
      if (online) sincronizar();
    });
    return () => {
      pararNativo();
      pararRede();
      pararGps();
    };
  }, []);

  // Mantém os avisos abaixo do cabeçalho, inclusive com a faixa de conexão aberta.
  useLayoutEffect(() => {
    const app = document.getElementById('app');
    const cabecalho = app?.querySelector<HTMLElement>('.cab');
    if (!app || !cabecalho) return;

    const atualizarAltura = () => app.style.setProperty('--altura-cab', `${cabecalho.offsetHeight}px`);
    atualizarAltura();
    const observador = new ResizeObserver(atualizarAltura);
    observador.observe(cabecalho);
    return () => observador.disconnect();
  }, [rota.caminho]);

  // Ao trocar de tela: título da aba e foco no título (leitor de tela).
  useEffect(() => {
    document.title = `${TITULOS[rota.caminho] ?? 'Minuano'} · Minuano`;
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    const foco = requestAnimationFrame(() => {
      const alvo =
        document.querySelector<HTMLElement>('[data-foco-principal]') ??
        document.querySelector<HTMLElement>('[data-foco]');
      alvo?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(foco);
  }, [rota.caminho]);

  return (
    <>
      <a class="pular" href="#conteudo" onClick={pularParaConteudo}>
        Pular para o conteúdo
      </a>
      <Tela key={rota.caminho} caminho={rota.caminho} rota={rota} />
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
    case '/remessa':
      return <Remessa />;
    case '/':
      return <Inicio />;
    case '/alerta':
      return <Alerta />;
    case '/guias':
      return <Guias tema={rota.params.get('tema')} />;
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
      return <Inicio />;
    case '/cadunico':
      return <Inicio />;
    default:
      return <Inicio />;
  }
}
