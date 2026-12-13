import { aoMudarConexao, estaOnline } from './rede';

/** Widget oficial, único por documento e independente das rotas do app. */
export function iniciarVLibras() {
  const carregar = () => {
    if (!estaOnline() || document.querySelector('script[data-vlibras-widget]')) return;
    const script = document.createElement('script');
    script.dataset.vlibrasWidget = 'true';
    script.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
    script.async = true;
    // O script oficial inicializa o widget automaticamente.
    // Permite nova tentativa quando a conexão voltar, sem bloquear o app offline.
    script.onerror = () => script.remove();
    document.body.appendChild(script);
  };
  carregar();
  aoMudarConexao((online) => {
    if (online) carregar();
  });
}
