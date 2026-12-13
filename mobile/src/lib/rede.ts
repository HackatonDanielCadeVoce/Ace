/**
 * Estado da conexão de rede com suporte nativo (@capacitor/network) e fallback Web.
 */
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { useEffect, useState } from 'preact/hooks';

export class SemConexao extends Error {
  constructor() {
    super('Sem conexão com a internet');
    this.name = 'SemConexao';
  }
}

let onlineAtual = typeof navigator !== 'undefined' ? navigator.onLine : true;
let monitorIniciado = false;
const ouvintes = new Set<(online: boolean) => void>();

function atualizarEstado(conectado: boolean): void {
  if (conectado === onlineAtual) return;
  onlineAtual = conectado;
  ouvintes.forEach((cb) => cb(onlineAtual));
}

/** Inicia os ouvintes nativos e do navegador uma única vez. */
export function iniciarMonitorConexao(): void {
  if (monitorIniciado) return;
  monitorIniciado = true;

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => atualizarEstado(true));
    window.addEventListener('offline', () => atualizarEstado(false));
  }

  if (Capacitor.isNativePlatform()) {
    Network.getStatus()
      .then((status) => atualizarEstado(status.connected))
      .catch(() => {});
    Network.addListener('networkStatusChange', (status) => {
      atualizarEstado(status.connected);
    }).catch(() => {});
  }
}

/** Indica se há conexão ativa neste momento. */
export function estaOnline(): boolean {
  if (!Capacitor.isNativePlatform() && typeof navigator !== 'undefined') {
    return navigator.onLine;
  }
  return onlineAtual;
}

/** Registra um callback para mudanças de conectividade. */
export function aoMudarConexao(cb: (online: boolean) => void): () => void {
  iniciarMonitorConexao();
  ouvintes.add(cb);
  return () => {
    ouvintes.delete(cb);
  };
}

/** Hook reativo que acompanha o estado online/offline no Android e na Web. */
export function useOnline(): boolean {
  const [online, setOnline] = useState<boolean>(() => estaOnline());
  useEffect(() => {
    setOnline(estaOnline());
    return aoMudarConexao(setOnline);
  }, []);
  return online;
}
