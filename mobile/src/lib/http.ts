/**
 * Helper HTTP para APIs externas e backend (CEP, clima, geocodificação, PostgreSQL API).
 * Usa CapacitorHttp nativo no Android (contornando restrições de CORS da WebView)
 * e fetch com AbortController na Web/PWA.
 */
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { estaOnline, SemConexao } from './rede';

export interface OpcoesHttpExterno {
  timeoutMs?: number;
  headersNativos?: Record<string, string>;
}

export class ErroHttpExterno extends Error {
  status: number;
  constructor(status: number, url: string) {
    super(`Erro ${status} ao consultar ${url}`);
    this.name = 'ErroHttpExterno';
    this.status = status;
  }
}

export async function obterJsonExterno<T>(url: string, opcoes: OpcoesHttpExterno = {}): Promise<T> {
  if (!estaOnline()) throw new SemConexao();
  const timeoutMs = opcoes.timeoutMs ?? 8000;

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      headers: {
        Accept: 'application/json',
        ...(opcoes.headersNativos ?? {}),
      },
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new ErroHttpExterno(res.status, url);
    }
    return (typeof res.data === 'string' ? JSON.parse(res.data) : res.data) as T;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!r.ok) {
      throw new ErroHttpExterno(r.status, url);
    }
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function enviarJsonExterno<T>(url: string, corpo: unknown, opcoes: OpcoesHttpExterno = {}): Promise<T> {
  if (!estaOnline()) throw new SemConexao();
  const timeoutMs = opcoes.timeoutMs ?? 12000;

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.post({
      url,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(opcoes.headersNativos ?? {}),
      },
      data: corpo,
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new ErroHttpExterno(res.status, url);
    }
    return (typeof res.data === 'string' ? JSON.parse(res.data) : res.data) as T;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(corpo),
      signal: controller.signal,
    });
    if (!r.ok) {
      throw new ErroHttpExterno(r.status, url);
    }
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
