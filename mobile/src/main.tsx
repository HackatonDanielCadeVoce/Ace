import { Capacitor } from '@capacitor/core';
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
requestAnimationFrame(() => document.getElementById('abertura')?.remove());
iniciarVLibras();
// Remove o cache de APIs de versões anteriores; acessos privados usam somente a rede.
if ('caches' in window) void caches.delete('nexo-api');

// Service worker: guarda o app e os dados para funcionar sem internet na web (PWA).
// No APK nativo (Capacitor), os assets já estão embutidos no pacote; manter SW no WebView
// faz a primeira abertura após atualização do APK servir a versão anterior em cache.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  if (Capacitor.isNativePlatform()) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      void caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  } else {
    import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({ immediate: true });
    });
  }
}
