import type { FeatureCollection, Geometry } from 'geojson';
import { boundary_geojson, sgb_sectors } from '../../../dashboard/data/pelotas_dashboard.json';

export const setoresPelotas = sgb_sectors.items;
export type SetorPelotas = (typeof setoresPelotas)[number];
export type LenteMapa = 'risco' | 'recorrencia' | 'populacao';

export const limitePelotas = boundary_geojson as FeatureCollection;
export const poligonosPelotas = sgb_sectors.geojson as FeatureCollection<Geometry, SetorPelotas>;

const vermelho = '#ef4444';
const laranja = '#f97316';
const amarelo = '#f59e0b';
const azul = '#0284c7';

export const legendasPelotas: Record<LenteMapa, { cor: string; texto: string; hachura?: string }[]> = {
  risco: [
    { cor: vermelho, texto: 'Risco muito alto', hachura: 'amostra--hachura amostra--hachura-cruzada' },
    { cor: amarelo, texto: 'Risco alto', hachura: 'amostra--hachura' },
  ],
  recorrencia: [
    { cor: vermelho, texto: 'Mais frequente' },
    { cor: laranja, texto: 'Frequente' },
    { cor: amarelo, texto: 'Ocasional' },
    { cor: azul, texto: 'Poucos registros' },
  ],
  populacao: [
    { cor: '#dc2626', texto: '7.000 ou mais' },
    { cor: laranja, texto: '3.500 a 6.999' },
    { cor: '#eab308', texto: 'Até 3.499' },
  ],
};

export function corDoSetor(setor: SetorPelotas, lente: LenteMapa): string {
  if (lente === 'recorrencia') {
    const indice = setor.recurrence_score;
    return indice >= 5 ? vermelho : indice === 4 ? laranja : indice === 3 ? amarelo : azul;
  }
  if (lente === 'populacao') {
    const pessoas = setor.people_estimated;
    return pessoas >= 7000 ? '#dc2626' : pessoas >= 3500 ? laranja : '#eab308';
  }
  return setor.risk_level === 'Muito alto' ? vermelho : amarelo;
}

export const resumoSetoresPelotas = {
  total: setoresPelotas.length,
  muitoAlto: setoresPelotas.filter((s) => s.risk_level === 'Muito alto').length,
  alto: setoresPelotas.filter((s) => s.risk_level === 'Alto').length,
  pessoasEstimadas: setoresPelotas.reduce((acc, s) => acc + (s.people_estimated ?? 0), 0),
};

const MECANISMOS: Record<string, string> = {
  lagunar_e_vento: 'Cheia lagunar agravada por vento sul/leste',
  canal_e_lagunar: 'Cheia do Canal São Gonçalo e nível da lagoa',
  arroio_urbano: 'Transbordamento de arroio urbano com chuva intensa',
  pluvial_urbano: 'Acúmulo de água da chuva e drenagem urbana',
  drenagem_e_arroio: 'Drenagem lenta e elevação de arroios',
};

export function formatarMecanismo(mecanismo?: string): string {
  if (!mecanismo) return 'Inundação e enxurrada em monitoramento SGB';
  return MECANISMOS[mecanismo] ?? mecanismo.replaceAll('_', ' ');
}
