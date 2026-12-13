/**
 * Ponto único de contato com o backend PostgreSQL (/api/publico/*) e previsões reais.
 * Quando VITE_API_URL não está configurado e o servidor estático não possui /api (ex.: vite preview),
 * usa dados locais de exemplo para preservar o modo de demonstração e offline.
 */
import { Capacitor } from '@capacitor/core';
import { ABRIGOS_EXEMPLO, ALERTA_EXEMPLO, MAPA_EXEMPLO } from './dados/exemplo';
import { buscarClimaOpenMeteo, lerLocalClima } from './lib/clima';
import { enviarJsonExterno, obterJsonExterno } from './lib/http';
import { estaOnline, SemConexao } from './lib/rede';
import type { Abrigo, Alerta, DadosMapa, EtapaPedido, LocalClima, NivelAlerta, Pedido, Previsao } from './tipos';

export { SemConexao };

const API_URL_EXPLICITA: string = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

function baseApi(): string {
  if (API_URL_EXPLICITA) return API_URL_EXPLICITA;
  return Capacitor.isNativePlatform() ? '' : '/api';
}

function esperar(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function redeSimulada<T>(valor: T, ms = 250): Promise<T> {
  if (!estaOnline()) throw new SemConexao();
  await esperar(ms);
  return JSON.parse(JSON.stringify(valor)) as T;
}

async function buscarPublico<T>(caminho: string, fallback: T): Promise<T> {
  const base = baseApi();
  if (!base) return redeSimulada(fallback);
  try {
    return await obterJsonExterno<T>(`${base}${caminho}`, { timeoutMs: 6000 });
  } catch (e) {
    if (e instanceof SemConexao) throw e;
    if (!API_URL_EXPLICITA) return redeSimulada(fallback);
    throw e;
  }
}

/** O banco usa "alerta" e "emergencia"; as telas usam "severo" e "extremo" (design.md). */
export function nivelDoBanco(severidade: string): NivelAlerta {
  const mapa: Record<string, NivelAlerta> = {
    informativo: 'informativo',
    atencao: 'atencao',
    alerta: 'severo',
    emergencia: 'extremo',
  };
  return mapa[severidade] ?? 'informativo';
}

/** Alertas publicados e válidos agora para Pelotas. */
export async function buscarAlertas(): Promise<Alerta[]> {
  return buscarPublico<Alerta[]>('/publico/alertas', [ALERTA_EXEMPLO]);
}

/** Abrigos com operação aberta, capacidade e ocupação. */
export async function buscarAbrigos(): Promise<Abrigo[]> {
  return buscarPublico<Abrigo[]>('/publico/abrigos', ABRIGOS_EXEMPLO);
}

export async function buscarPrevisao(local?: LocalClima): Promise<Previsao> {
  return buscarClimaOpenMeteo(local ?? lerLocalClima());
}

/** Camadas públicas do mapa (áreas de alagamento e faixa de vento). */
export async function buscarMapa(): Promise<DadosMapa> {
  const base = baseApi();
  if (!base) return redeSimulada(MAPA_EXEMPLO);
  try {
    const dados = await obterJsonExterno<DadosMapa>(`${base}/publico/mapa`, { timeoutMs: 6000 });
    return { ...dados, origem: 'api' };
  } catch (e) {
    if (e instanceof SemConexao) throw e;
    if (!API_URL_EXPLICITA) return redeSimulada(MAPA_EXEMPLO);
    throw e;
  }
}

export interface RespostaEnvio {
  protocolo: string;
  recebidoEm: string;
  etapa: EtapaPedido;
}

/**
 * Envia um pedido de laudo ao backend (/publico/laudos).
 * Lança SemConexao quando não há internet para manter o pedido na fila offline.
 */
export async function enviarPedido(pedido: Pedido): Promise<RespostaEnvio> {
  const base = baseApi();
  if (base) {
    try {
      return await enviarJsonExterno<RespostaEnvio>(`${base}/publico/laudos`, {
        situacao: pedido.situacao,
        endereco: pedido.endereco,
        responsavel: pedido.responsavel,
        fotos: (pedido.fotos ?? []).slice(0, 3).map((dataUrl, idx) => ({
          nome: `foto-${idx + 1}.jpg`,
          dataUrl,
        })),
      });
    } catch (e) {
      if (e instanceof SemConexao) throw e;
      if (API_URL_EXPLICITA) throw e;
    }
  }
  await redeSimulada(null, 500);
  return { protocolo: pedido.protocolo, recebidoEm: new Date().toISOString(), etapa: 'em_analise' };
}

export interface StatusProtocoloRemoto {
  protocolo: string;
  etapa: EtapaPedido;
  etapaDesde?: string;
}

export async function consultarPedidos(protocolos: string[]): Promise<StatusProtocoloRemoto[]> {
  const base = baseApi();
  if (!base || protocolos.length === 0) return [];
  try {
    const query = encodeURIComponent(protocolos.join(','));
    return await obterJsonExterno<StatusProtocoloRemoto[]>(`${base}/publico/laudos?protocolos=${query}`, {
      timeoutMs: 6000,
    });
  } catch {
    return [];
  }
}
