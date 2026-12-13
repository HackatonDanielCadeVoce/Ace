/**
 * Dados públicos com cache local: o app mostra sempre a última versão salva
 * e tenta atualizar quando há internet.
 */
import { buscarAbrigos, buscarAlertas, buscarMapa, buscarPrevisao } from './api';
import { gravar, ler, useSalvo } from './armazenamento';
import { lerLocalClima } from './lib/clima';
import { locaisHistoricos } from './dados/locais';
import type { Abrigo, Alerta, DadosMapa, LocalClima, Previsao } from './tipos';

export interface Cache<T> {
  dados: T;
  /** Quando o aparelho salvou. */
  salvoEm: string;
}

export type OrigemMapaResolvida = 'api' | 'exemplo' | 'desconhecida';

const CHAVES = {
  alertas: 'minuano:v2:alertas',
  estadoAlertas: 'minuano:v2:estado-alertas',
  abrigos: 'minuano:v2:abrigos',
  previsao: 'minuano:v2:previsao',

  mapa: 'minuano:v2:mapa',
} as const;

const TOLERANCIA_COORD = 0.0001;

function mesmoLocal(
  a?: Pick<LocalClima, 'lat' | 'lng'>,
  b?: Pick<LocalClima, 'lat' | 'lng'>,
): boolean {
  if (!a || !b) return false;
  if (!Number.isFinite(a.lat) || !Number.isFinite(a.lng) || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) {
    return false;
  }
  return Math.abs(a.lat - b.lat) <= TOLERANCIA_COORD && Math.abs(a.lng - b.lng) <= TOLERANCIA_COORD;
}

export function origemDoMapa(dados: DadosMapa): OrigemMapaResolvida {
  return dados.origem === 'api' ? 'api' : 'desconhecida';
}

const INICIAL = {
  alertas: { dados: [], salvoEm: '' },
  abrigos: { dados: locaisHistoricos, salvoEm: '' },
  previsao: { dados: { atualizadoEm: '', itens: [] }, salvoEm: '' },
  mapa: { dados: { atualizadoEm: '', alagamento: [], ventos: {
    titulo: '', descricao: '', rotulo: '', posicaoRotulo: [0, 0], contorno: [],
  }} as DadosMapa, salvoEm: '' },
};

type EstadoAlertas = 'carregando' | 'atualizado' | 'indisponivel';
export function useAlertas() {
  const cache = useSalvo<Cache<Alerta[]>>(CHAVES.alertas, INICIAL.alertas);
  const estado = useSalvo<EstadoAlertas>(CHAVES.estadoAlertas, 'carregando');
  return { ...cache, dados: cache.dados.filter(a => Date.parse(a.validoAte) > Date.now()), estado };
}
export const useAbrigos = () => useSalvo<Cache<Abrigo[]>>(CHAVES.abrigos, INICIAL.abrigos);
export const usePrevisao = () => useSalvo<Cache<Previsao>>(CHAVES.previsao, INICIAL.previsao);
export const useMapa = () => useSalvo<Cache<DadosMapa>>(CHAVES.mapa, INICIAL.mapa);

export function alertaAtual(): Alerta | undefined {
  return ler<Cache<Alerta[]>>(CHAVES.alertas, INICIAL.alertas).dados.find(a => Date.parse(a.validoAte) > Date.now());
}

async function atualizarUm<T>(chave: string, buscar: () => Promise<T>): Promise<boolean> {
  try {
    const dados = await buscar();
    return gravar<Cache<T>>(chave, { dados, salvoEm: new Date().toISOString() });
  } catch {
    return false; // Sem internet ou erro: continua com o que está salvo.
  }
}

/** Atualiza somente a previsão do clima para o local escolhido (e reaproveita para Pelotas quando coincidir). */
export async function atualizarPrevisao(local?: LocalClima): Promise<boolean> {
  const alvo = local ?? lerLocalClima();
  try {
    const dados = await buscarPrevisao(alvo);
    const salvoEm = new Date().toISOString();
    const okPrevisao = mesmoLocal(lerLocalClima(), alvo)
      ? gravar<Cache<Previsao>>(CHAVES.previsao, { dados, salvoEm })
      : false;
    return okPrevisao;
  } catch {
    return false;
  }
}

let recargaAlertas: Promise<boolean> | undefined;
function atualizarAlertas(): Promise<boolean> {
  if (!recargaAlertas) {
    gravar<EstadoAlertas>(CHAVES.estadoAlertas, 'carregando');
    recargaAlertas = atualizarUm(CHAVES.alertas, buscarAlertas).then(ok => {
      gravar<EstadoAlertas>(CHAVES.estadoAlertas, ok ? 'atualizado' : 'indisponivel');
      return ok;
    }).finally(() => { recargaAlertas = undefined; });
  }
  return recargaAlertas;
}

export const atualizarMapa = () => atualizarUm(CHAVES.mapa, buscarMapa);

/** Atualiza tudo em paralelo. Retorna true se ao menos uma fonte respondeu. */
export async function atualizarDados(): Promise<boolean> {
  const r = await Promise.all([
    atualizarAlertas(),
    atualizarUm(CHAVES.abrigos, buscarAbrigos),
    atualizarPrevisao(),
    atualizarMapa(),
  ]);
  return r.some(Boolean);
}
