/**
 * Consulta de CEP (BrasilAPI v2 + ViaCEP) e geocodificação (Nominatim) com cache local.
 */
import { gravar, ler } from '../armazenamento';
import { mascaraCep, soDigitos } from './formato';
import { obterJsonExterno } from './http';
import { SemConexao } from './rede';

export interface EnderecoCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
  lat?: number;
  lng?: number;
  fonte: 'brasilapi' | 'viacep' | 'nominatim';
}

export class CepNaoEncontradoError extends Error {
  constructor(msg = 'CEP não encontrado. Confira os 8 números ou preencha a rua manualmente.') {
    super(msg);
    this.name = 'CepNaoEncontradoError';
  }
}

interface RespostaBrasilApiV2 {
  cep?: string;
  state?: string;
  city?: string;
  neighborhood?: string;
  street?: string;
  location?: {
    coordinates?: {
      latitude?: string | number;
      longitude?: string | number;
    };
  };
}

interface RespostaViaCep {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
}

interface ItemNominatimSearch {
  lat?: string;
  lon?: string;
}

interface RespostaNominatimReverse {
  address?: {
    road?: string;
    pedestrian?: string;
    residential?: string;
    suburb?: string;
    neighbourhood?: string;
    quarter?: string;
    city_district?: string;
    municipality?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    postcode?: string;
    'ISO3166-2-lvl4'?: string;
  };
}

const HEADERS_NOMINATIM = { 'User-Agent': 'NEXO-DefesaCivil-Pelotas/0.1' };

function extrairCoord(valor: string | number | undefined): number | undefined {
  if (valor === undefined || valor === '') return undefined;
  const n = Number(valor);
  return Number.isFinite(n) ? n : undefined;
}

export async function buscarCep(cepBruto: string): Promise<EnderecoCep> {
  const digitos = soDigitos(cepBruto);
  if (digitos.length !== 8) {
    throw new Error('Digite os 8 números do CEP.');
  }

  const chaveCache = `cache:cep:${digitos}`;
  const emCache = ler<EnderecoCep | null>(chaveCache, null);
  if (emCache && (emCache.logradouro || emCache.cidade)) {
    return emCache;
  }

  let br: RespostaBrasilApiV2 | null = null;
  let via: RespostaViaCep | null = null;
  let erroConexao: SemConexao | null = null;

  try {
    br = await obterJsonExterno<RespostaBrasilApiV2>(`https://brasilapi.com.br/api/cep/v2/${digitos}`, {
      timeoutMs: 7000,
    });
  } catch (e) {
    if (e instanceof SemConexao) throw e;
  }

  const precisaViaCep = !br || !br.street?.trim() || !br.neighborhood?.trim();
  if (precisaViaCep) {
    try {
      const resp = await obterJsonExterno<RespostaViaCep>(`https://viacep.com.br/ws/${digitos}/json/`, {
        timeoutMs: 7000,
      });
      if (!resp.erro && (resp.localidade || resp.logradouro)) {
        via = resp;
      }
    } catch (e) {
      if (e instanceof SemConexao) erroConexao = e;
    }
  }

  if (!br && !via) {
    if (erroConexao) throw erroConexao;
    throw new CepNaoEncontradoError();
  }

  const cidade = via?.localidade?.trim() || br?.city?.trim() || '';
  const uf = via?.uf?.trim() || br?.state?.trim() || '';
  const logradouro = via?.logradouro?.trim() || br?.street?.trim() || '';
  const bairro = via?.bairro?.trim() || br?.neighborhood?.trim() || '';

  if (!cidade && !logradouro) {
    throw new CepNaoEncontradoError();
  }

  const lat = extrairCoord(br?.location?.coordinates?.latitude);
  const lng = extrairCoord(br?.location?.coordinates?.longitude);

  const resultado: EnderecoCep = {
    cep: mascaraCep(digitos),
    logradouro,
    bairro,
    cidade,
    uf,
    lat,
    lng,
    fonte: via && (!br || !br.street?.trim() || !br.neighborhood?.trim()) ? 'viacep' : 'brasilapi',
  };

  gravar(chaveCache, resultado);
  return resultado;
}

export async function resolverCoordenadasCep(end: EnderecoCep): Promise<{ lat: number; lng: number } | null> {
  if (end.lat !== undefined && end.lng !== undefined) {
    return { lat: end.lat, lng: end.lng };
  }

  const digitos = soDigitos(end.cep);
  const tentar = async (url: string): Promise<{ lat: number; lng: number } | null> => {
    try {
      const lista = await obterJsonExterno<ItemNominatimSearch[]>(url, {
        timeoutMs: 7000,
        headersNativos: HEADERS_NOMINATIM,
      });
      const primeiro = lista[0];
      if (!primeiro) return null;
      const lat = Number(primeiro.lat);
      const lng = Number(primeiro.lon);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
      return null;
    } catch {
      return null;
    }
  };

  let coords: { lat: number; lng: number } | null = null;
  if (digitos.length === 8) {
    coords = await tentar(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&postalcode=${digitos}&countrycodes=br&limit=1`,
    );
  }
  if (!coords && end.cidade) {
    const q = encodeURIComponent([end.cidade, end.uf, 'Brasil'].filter(Boolean).join(', '));
    coords = await tentar(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${q}&limit=1`);
  }

  if (coords && digitos.length === 8) {
    gravar(`cache:cep:${digitos}`, { ...end, lat: coords.lat, lng: coords.lng });
  }
  return coords;
}

function extrairUf(addr: NonNullable<RespostaNominatimReverse['address']>): string {
  const iso = addr['ISO3166-2-lvl4'];
  if (iso && iso.includes('-')) {
    return iso.split('-')[1] ?? '';
  }
  const estado = addr.state?.trim() ?? '';
  return estado.length === 2 ? estado.toUpperCase() : estado;
}

export async function buscarEnderecoPorCoordenadas(lat: number, lng: number): Promise<EnderecoCep | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&accept-language=pt-BR`;
    const resp = await obterJsonExterno<RespostaNominatimReverse>(url, {
      timeoutMs: 7000,
      headersNativos: HEADERS_NOMINATIM,
    });
    const a = resp.address;
    if (!a) return null;

    const digitosCep = soDigitos(a.postcode ?? '');
    const cep = digitosCep.length === 8 ? mascaraCep(digitosCep) : '';
    const logradouro = a.road ?? a.pedestrian ?? a.residential ?? '';
    const bairro = a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? '';
    const cidade = a.municipality ?? a.city ?? a.town ?? a.village ?? '';
    const uf = extrairUf(a);

    if (!logradouro && !bairro && !cidade && !cep) return null;

    return {
      cep,
      logradouro,
      bairro,
      cidade,
      uf,
      lat,
      lng,
      fonte: 'nominatim',
    };
  } catch {
    return null;
  }
}
