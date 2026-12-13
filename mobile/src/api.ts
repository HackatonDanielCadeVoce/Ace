import { Capacitor } from '@capacitor/core';
import { buscarClimaOpenMeteo, lerLocalClima } from './lib/clima';
import { enviarJsonExterno, obterJsonExterno } from './lib/http';
import { SemConexao } from './lib/rede';
import type { Abrigo, Alerta, DadosMapa, EtapaPedido, LocalClima, NivelAlerta, Pedido, Previsao } from './tipos';

export { SemConexao };

const API_URL_EXPLICITA: string = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

function baseApi(): string {
  if (API_URL_EXPLICITA) return API_URL_EXPLICITA;
  return Capacitor.isNativePlatform() ? '' : '/api';
}

async function buscarPublico<T>(caminho: string): Promise<T> {
  const base = baseApi();
  if (!base) throw new SemConexao();
  return obterJsonExterno<T>(base + caminho, { timeoutMs: 6000 });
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
  return buscarPublico<Alerta[]>('/publico/alertas');
}

/** Abrigos com operação aberta, capacidade e ocupação. */
export async function buscarAbrigos(): Promise<Abrigo[]> {
  return buscarPublico<Abrigo[]>('/publico/abrigos');
}

export async function buscarPrevisao(local?: LocalClima): Promise<Previsao> {
  return buscarClimaOpenMeteo(local ?? lerLocalClima());
}

/** Camadas públicas do mapa (áreas de alagamento e faixa de vento). */
export async function buscarMapa(): Promise<DadosMapa> {
  const dados = await buscarPublico<DadosMapa>('/publico/mapa');
  return { ...dados, origem: 'api' };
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
  if (!base) throw new SemConexao();
  return enviarJsonExterno<RespostaEnvio>(`${base}/publico/laudos`, {
    chaveEnvio: pedido.id,
    situacao: pedido.situacao,
    endereco: pedido.endereco,
    responsavel: pedido.responsavel,
    fotos: (pedido.fotos ?? []).slice(0, 3).map((dataUrl, idx) => ({
      nome: `foto-${idx + 1}.jpg`,
      dataUrl,
    })),
  });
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
