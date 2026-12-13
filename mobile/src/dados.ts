/**
 * Dados públicos com cache local: o app mostra sempre a última versão salva
 * e tenta atualizar quando há internet.
 */
import { buscarAbrigos, buscarAlertas, buscarMapa, buscarPrevisao } from './api';
import { gravar, ler, useSalvo } from './armazenamento';
import { ABRIGOS_EXEMPLO, ALERTA_EXEMPLO, MAPA_EXEMPLO, PREVISAO_EXEMPLO } from './dados/exemplo';
import { LOCAL_CLIMA_PADRAO } from './lib/clima';
import type { Abrigo, Alerta, DadosMapa, LocalClima, Previsao } from './tipos';

export interface Cache<T> {
  dados: T;
  /** Quando o aparelho salvou. */
  salvoEm: string;
}

const CHAVES = {
  alertas: 'cache:alertas',
  abrigos: 'cache:abrigos',
  previsao: 'cache:previsao',
  ventoPelotas: 'cache:vento-pelotas',
  mapa: 'cache:mapa',
} as const;

// Na primeira abertura sem internet, o app já traz os dados de exemplo embutidos.
// Com a API real, este valor inicial deve ser vazio (ou o último boletim publicado no build).
const INICIAL = {
  alertas: { dados: [ALERTA_EXEMPLO], salvoEm: ALERTA_EXEMPLO.atualizadoEm },
  abrigos: { dados: ABRIGOS_EXEMPLO, salvoEm: ALERTA_EXEMPLO.atualizadoEm },
  previsao: { dados: PREVISAO_EXEMPLO, salvoEm: PREVISAO_EXEMPLO.atualizadoEm },
  ventoPelotas: { dados: PREVISAO_EXEMPLO, salvoEm: PREVISAO_EXEMPLO.atualizadoEm },
  mapa: { dados: MAPA_EXEMPLO, salvoEm: MAPA_EXEMPLO.atualizadoEm },
};

export const useAlertas = () => useSalvo<Cache<Alerta[]>>(CHAVES.alertas, INICIAL.alertas);
export const useAbrigos = () => useSalvo<Cache<Abrigo[]>>(CHAVES.abrigos, INICIAL.abrigos);
export const usePrevisao = () => useSalvo<Cache<Previsao>>(CHAVES.previsao, INICIAL.previsao);
export const useVentoPelotas = () => useSalvo<Cache<Previsao>>(CHAVES.ventoPelotas, INICIAL.ventoPelotas);
export const useMapa = () => useSalvo<Cache<DadosMapa>>(CHAVES.mapa, INICIAL.mapa);

export function alertaAtual(): Alerta | undefined {
  return ler<Cache<Alerta[]>>(CHAVES.alertas, INICIAL.alertas).dados[0];
}

async function atualizarUm<T>(chave: string, buscar: () => Promise<T>): Promise<boolean> {
  try {
    const dados = await buscar();
    gravar<Cache<T>>(chave, { dados, salvoEm: new Date().toISOString() });
    return true;
  } catch {
    return false; // Sem internet ou erro: continua com o que está salvo.
  }
}

/** Atualiza somente a previsão do clima para o local escolhido. */
export async function atualizarPrevisao(local?: LocalClima): Promise<boolean> {
  return atualizarUm(CHAVES.previsao, () => buscarPrevisao(local));
}

/** Atualiza a previsão de vento exclusiva das coordenadas fixas de Pelotas (para o mapa). */
export async function atualizarVentoPelotas(): Promise<boolean> {
  return atualizarUm(CHAVES.ventoPelotas, () => buscarPrevisao(LOCAL_CLIMA_PADRAO));
}

/** Atualiza tudo em paralelo. Retorna true se ao menos uma fonte respondeu. */
export async function atualizarDados(): Promise<boolean> {
  const r = await Promise.all([
    atualizarUm(CHAVES.alertas, buscarAlertas),
    atualizarUm(CHAVES.abrigos, buscarAbrigos),
    atualizarUm(CHAVES.previsao, () => buscarPrevisao()),
    atualizarVentoPelotas(),
    atualizarUm(CHAVES.mapa, buscarMapa),
  ]);
  return r.some(Boolean);
}
