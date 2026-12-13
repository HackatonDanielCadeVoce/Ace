import { render } from 'preact';
// Fonte empacotada no app (funciona sem internet). Só o subconjunto latino, que cobre o português.
import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-600.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './estilos.css';
import './tema-municipal.css';
import { App } from './app';
import { iniciarVLibras } from './lib/vlibras';

render(<App />, document.getElementById('app')!);
iniciarVLibras();
// Remove o cache de APIs de versões anteriores; acessos privados usam somente a rede.
if ('caches' in window) void caches.delete('nexo-api');

// Service worker: guarda o app e os dados para funcionar sem internet.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({ immediate: true });
  });
}
