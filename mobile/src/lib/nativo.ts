/**
 * Integrações nativas do Capacitor 8 no Android (App, StatusBar, Browser, Haptics, LocalNotifications)
 * com fallback seguro na Web/PWA.
 */
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { Alerta } from '../tipos';

export type TipoTema = 'claro' | 'escuro' | 'alto-contraste';

const COR_BARRA_TEMA: Record<TipoTema, string> = {
  claro: '#0A2E5C',
  escuro: '#081A33',
  'alto-contraste': '#000000',
};

export function aplicarStatusBarTema(tema: TipoTema): void {
  if (!Capacitor.isNativePlatform()) return;
  const color = COR_BARRA_TEMA[tema];
  StatusBar.setBackgroundColor({ color }).catch(() => {});
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
}

export function iniciarIntegracaoNativa(aoVoltarPrimeiroPlano?: () => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};

  const handles: Promise<PluginListenerHandle>[] = [];

  StatusBar.setBackgroundColor({ color: COR_BARRA_TEMA.claro }).catch(() => {});
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});

  handles.push(
    App.addListener('backButton', ({ canGoBack }) => {
      const hash = location.hash.replace(/^#/, '') || '/';
      if (hash !== '/' && hash !== '') {
        if (canGoBack) history.back();
        else location.hash = '#/';
        return;
      }
      App.exitApp().catch(() => {});
    }),
  );

  handles.push(
    App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) aoVoltarPrimeiroPlano?.();
    }),
  );

  return () => {
    for (const h of handles) {
      h.then((item) => item.remove()).catch(() => {});
    }
  };
}

export function abrirLinkExterno(url: string): void {
  if (Capacitor.isNativePlatform() && /^https?:\/\//i.test(url)) {
    Browser.open({ url, toolbarColor: '#0A2E5C' }).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function vibrarLeve(tipo: 'leve' | 'sucesso' | 'alerta' = 'leve'): void {
  if (!Capacitor.isNativePlatform()) return;
  if (tipo === 'sucesso') {
    Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  } else if (tipo === 'alerta') {
    Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
  } else {
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  }
}

export async function pedirNotificacaoAlerta(alerta: Alerta): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        perm = await LocalNotifications.requestPermissions();
      }
      if (perm.display !== 'granted') {
        return 'Notificações não permitidas no celular. Você ainda pode cadastrar seu CEP pelo SMS 40199.';
      }
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 40199,
            title: `${alerta.titulo} · Defesa Civil`,
            body: `${alerta.resumo}. ${alerta.acoes[0] ?? 'Veja as orientações no app.'}`,
            schedule: { at: new Date(Date.now() + 1000) },
            isExactNotification: false,
          },
        ],
      });
      vibrarLeve('sucesso');
      return 'Aviso ativado neste celular. Para alertas mesmo sem internet, envie seu CEP por SMS para 40199.';
    } catch {
      return 'Não foi possível ativar o aviso agora. Você pode cadastrar seu CEP pelo SMS gratuito 40199.';
    }
  }

  if (typeof Notification !== 'undefined') {
    try {
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm === 'granted') {
        new Notification(`${alerta.titulo} · Defesa Civil`, {
          body: `${alerta.resumo}. ${alerta.acoes[0] ?? ''}`,
        });
        return 'Notificação ativada neste navegador. Sem internet, use também o SMS gratuito 40199.';
      }
    } catch {
      // Ignora em navegadores que restringem Notification construtor sem SW.
    }
  }

  return 'Envie seu CEP por SMS para 40199 para receber os alertas oficiais de graça mesmo sem dados móveis.';
}
