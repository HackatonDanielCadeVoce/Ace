/**
 * Dados públicos com cache local: o app mostra sempre a última versão salva
 * e tenta atualizar quando há internet.
 */
import { useMemo } from 'preact/hooks';
import { buscarAbrigos, buscarAlertas, buscarMapa, buscarPrevisao } from './api';
import { gravar, ler, useSalvo } from './armazenamento';
import { ABRIGOS_EXEMPLO, ALERTA_EXEMPLO, MAPA_EXEMPLO, PREVISAO_EXEMPLO } from './dados/exemplo';
import { lerLocalClima, LOCAL_CLIMA_PADRAO } from './lib/clima';
import type { Abrigo, Alerta, DadosMapa, LocalClima, Previsao } from './tipos';

export interface Cache<T> {
  dados: T;
  /** Quando o aparelho salvou. */
  salvoEm: string;
}

export type OrigemMapaResolvida = 'api' | 'exemplo' | 'desconhecida';

const CHAVES = {
  alertas: 'cache:alertas',
  abrigos: 'cache:abrigos',
  previsao: 'cache:previsao',
  ventoPelotas: 'cache:vento-pelotas',
  mapa: 'cache:mapa',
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

function pareceMapaExemploLegado(dados: DadosMapa): boolean {
  if (!Array.isArray(dados.alagamento) || dados.atualizadoEm !== MAPA_EXEMPLO.atualizadoEm) {
    return false;
  }
  if (dados.alagamento.length !== MAPA_EXEMPLO.alagamento.length) {
    return false;
  }
  const mesmosIds = dados.alagamento.every((area, i) => area.id === MAPA_EXEMPLO.alagamento[i]?.id);
  return mesmosIds && dados.ventos?.titulo === MAPA_EXEMPLO.ventos.titulo;
}

export function origemDoMapa(dados: DadosMapa): OrigemMapaResolvida {
  if (dados.origem === 'api') return 'api';
  if (dados.origem === 'exemplo' || pareceMapaExemploLegado(dados)) return 'exemplo';
  return 'desconhecida';
}

// Na primeira abertura sem internet, o app já traz os dados de exemplo embutidos.
// Com a API real, este valor inicial deve ser vazio (ou o último boletim publicado no build).
const INICIAL = {
  alertas: { dados: [ALERTA_EXEMPLO], salvoEm: ALERTA_EXEMPLO.atualizadoEm },
  abrigos: { dados: ABRIGOS_EXEMPLO, salvoEm: ALERTA_EXEMPLO.atualizadoEm },
  previsao: { dados: PREVISAO_EXEMPLO, salvoEm: PREVISAO_EXEMPLO.atualizadoEm },
  ventoPelotas: { dados: PREVISAO_EXEMPLO, salvoEm: PREVISAO_EXEMPLO.atualizadoEm },
  mapa: { dados: MAPA_EXEMPLO, salvoEm: MAPA_EXEMPLO.atualizadoEm },
};

function previsaoLegacyPelotas(): Cache<Previsao> | null {
  const prevSalva = ler<Cache<Previsao> | null>(CHAVES.previsao, null);
  if (prevSalva?.dados?.fonte === 'open-meteo' && mesmoLocal(prevSalva.dados.local, LOCAL_CLIMA_PADRAO)) {
    return {
      dados: { ...prevSalva.dados, local: LOCAL_CLIMA_PADRAO },
      salvoEm: prevSalva.salvoEm,
    };
  }
  return null;
}

function inicialVentoPelotas(): Cache<Previsao> {
  return previsaoLegacyPelotas() ?? INICIAL.ventoPelotas;
}

function migrarCachesLegados(): void {
  try {
    const mapaSalvo = ler<Cache<DadosMapa> | null>(CHAVES.mapa, null);
    if (mapaSalvo?.dados && mapaSalvo.dados.origem === undefined && pareceMapaExemploLegado(mapaSalvo.dados)) {
      gravar<Cache<DadosMapa>>(CHAVES.mapa, {
        ...mapaSalvo,
        dados: { ...mapaSalvo.dados, origem: 'exemplo' },
      });
    }

    if (ler<Cache<Previsao> | null>(CHAVES.ventoPelotas, null) === null) {
      const migrada = previsaoLegacyPelotas();
      if (migrada) {
        gravar<Cache<Previsao>>(CHAVES.ventoPelotas, migrada);
      }
    }
  } catch {
    // Falha ao migrar caches antigos não impede o uso normal do app.
  }
}

migrarCachesLegados();

export const useAlertas = () => useSalvo<Cache<Alerta[]>>(CHAVES.alertas, INICIAL.alertas);
export const useAbrigos = () => useSalvo<Cache<Abrigo[]>>(CHAVES.abrigos, INICIAL.abrigos);
export const usePrevisao = () => useSalvo<Cache<Previsao>>(CHAVES.previsao, INICIAL.previsao);
export const useVentoPelotas = () => {
  const padrao = useMemo(() => inicialVentoPelotas(), []);
  return useSalvo<Cache<Previsao>>(CHAVES.ventoPelotas, padrao);
};
export const useMapa = () => useSalvo<Cache<DadosMapa>>(CHAVES.mapa, INICIAL.mapa);

export function alertaAtual(): Alerta | undefined {
  return ler<Cache<Alerta[]>>(CHAVES.alertas, INICIAL.alertas).dados[0];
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
    const okPelotas = mesmoLocal(alvo, LOCAL_CLIMA_PADRAO)
      ? gravar<Cache<Previsao>>(CHAVES.ventoPelotas, {
          dados: { ...dados, local: LOCAL_CLIMA_PADRAO },
          salvoEm,
        })
      : false;
    return okPrevisao || okPelotas;
  } catch {
    return false;
  }
}

/** Atualiza a previsão de vento exclusiva das coordenadas fixas de Pelotas (para o mapa). */
export async function atualizarVentoPelotas(): Promise<boolean> {
  return atualizarUm(CHAVES.ventoPelotas, () => buscarPrevisao(LOCAL_CLIMA_PADRAO));
}

/** Atualiza as camadas públicas do mapa; retorna true somente quando a resposta veio do servidor e foi salva. */
export async function atualizarMapa(): Promise<boolean> {
  try {
    const dados = await buscarMapa();
    if (dados.origem !== 'api') {
      const atual = ler<Cache<DadosMapa> | null>(CHAVES.mapa, null);
      if (!atual || origemDoMapa(atual.dados) === 'exemplo') {
        gravar<Cache<DadosMapa>>(CHAVES.mapa, { dados, salvoEm: new Date().toISOString() });
      }
      return false;
    }
    return gravar<Cache<DadosMapa>>(CHAVES.mapa, { dados, salvoEm: new Date().toISOString() });
  } catch {
    return false;
  }
}

/** Atualiza tudo em paralelo. Retorna true se ao menos uma fonte respondeu. */
export async function atualizarDados(): Promise<boolean> {
  const localUsuario = lerLocalClima();
  const atualizaClima = mesmoLocal(localUsuario, LOCAL_CLIMA_PADRAO)
    ? [atualizarPrevisao(localUsuario)]
    : [
        atualizarUm(CHAVES.previsao, () => buscarPrevisao(localUsuario)),
        atualizarVentoPelotas(),
      ];

  const r = await Promise.all([
    atualizarUm(CHAVES.alertas, buscarAlertas),
    atualizarUm(CHAVES.abrigos, buscarAbrigos),
    ...atualizaClima,
    atualizarMapa(),
  ]);
  return r.some(Boolean);
}
