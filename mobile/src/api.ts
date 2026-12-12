/**
 * Ponto único de contato com o backend.
 *
 * Hoje todas as funções são simuladas com os dados de src/dados/exemplo.ts.
 * Quando a API existir, defina VITE_API_URL (ex.: https://nexo.pelotas.rs.gov.br/api)
 * e ajuste o corpo de cada função. As telas não precisam mudar.
 *
 * Fontes previstas no banco (database/migrations/004_abrigos_publicacao.sql):
 *   publico.alertas, publico.alertas_areas, publico.areas e publico.abrigos.
 */
import {
  ABRIGOS_EXEMPLO,
  ALERTA_EXEMPLO,
  MAPA_EXEMPLO,
  PREVISAO_EXEMPLO,
} from './dados/exemplo';
import type { Abrigo, Alerta, DadosMapa, EtapaPedido, NivelAlerta, Pedido, Previsao } from './tipos';

const API_URL: string = import.meta.env.VITE_API_URL ?? '';

export class SemConexao extends Error {
  constructor() {
    super('Sem conexão com a internet');
    this.name = 'SemConexao';
  }
}

function esperar(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Simula a rede: falha sem internet e demora um pouco com internet. */
async function redeSimulada<T>(valor: T, ms = 400): Promise<T> {
  if (!navigator.onLine) throw new SemConexao();
  await esperar(ms);
  return JSON.parse(JSON.stringify(valor)) as T;
}

async function obterJson<T>(caminho: string, init?: RequestInit): Promise<T> {
  if (!navigator.onLine) throw new SemConexao();
  const r = await fetch(`${API_URL}${caminho}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`Erro ${r.status} em ${caminho}`);
  return (await r.json()) as T;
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
  if (API_URL) return obterJson<Alerta[]>('/publico/alertas');
  return redeSimulada([ALERTA_EXEMPLO]);
}

/** Abrigos com operação aberta, capacidade e ocupação. */
export async function buscarAbrigos(): Promise<Abrigo[]> {
  if (API_URL) return obterJson<Abrigo[]>('/publico/abrigos');
  return redeSimulada(ABRIGOS_EXEMPLO);
}

export async function buscarPrevisao(): Promise<Previsao> {
  if (API_URL) return obterJson<Previsao>('/publico/previsao');
  return redeSimulada(PREVISAO_EXEMPLO);
}

/** Camadas públicas do mapa (áreas de alagamento e faixa de vento). */
export async function buscarMapa(): Promise<DadosMapa> {
  if (API_URL) return obterJson<DadosMapa>('/publico/mapa');
  return redeSimulada(MAPA_EXEMPLO);
}

export interface RespostaEnvio {
  protocolo: string;
  recebidoEm: string;
  etapa: EtapaPedido;
}

/**
 * Envia um pedido de laudo. Lança SemConexao quando não há internet:
 * quem chama deixa o pedido na fila (src/fila.ts).
 * As fotos já vêm comprimidas no aparelho.
 */
export async function enviarPedido(pedido: Pedido): Promise<RespostaEnvio> {
  if (API_URL) {
    return obterJson<RespostaEnvio>('/laudos', { method: 'POST', body: JSON.stringify(pedido) });
  }
  await redeSimulada(null, 900);
  // O backend real confirma o protocolo gerado no aparelho ou devolve outro.
  return { protocolo: pedido.protocolo, recebidoEm: new Date().toISOString(), etapa: 'em_analise' };
}
