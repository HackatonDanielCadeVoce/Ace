/**
 * Previsão do tempo real (Open-Meteo), preferências de local e formatação de unidades.
 */
import { gravar, ler, useSalvo } from '../armazenamento';
import type {
  ClimaAtual,
  CondicaoClima,
  DiaPrevisao,
  HoraVento,
  LocalClima,
  Previsao,
  UnidadesClima,
  UnidadeTemp,
  UnidadeVento,
} from '../tipos';
import { obterJsonExterno } from './http';

export const LOCAL_CLIMA_PADRAO: LocalClima = {
  nome: 'Pelotas, RS',
  lat: -31.7654,
  lng: -52.3376,
  origem: 'padrao',
};

export const UNIDADES_CLIMA_PADRAO: UnidadesClima = {
  temp: 'C',
  vento: 'kmh',
};

const CHAVE_LOCAL = 'local-clima';
const CHAVE_UNIDADES = 'unidades-clima';

export const useLocalClima = () => useSalvo<LocalClima>(CHAVE_LOCAL, LOCAL_CLIMA_PADRAO);
export const lerLocalClima = () => ler<LocalClima>(CHAVE_LOCAL, LOCAL_CLIMA_PADRAO);
export const salvarLocalClima = (local: LocalClima) => gravar(CHAVE_LOCAL, local);

export const useUnidadesClima = () => useSalvo<UnidadesClima>(CHAVE_UNIDADES, UNIDADES_CLIMA_PADRAO);
export const salvarUnidadesClima = (unidades: UnidadesClima) => gravar(CHAVE_UNIDADES, unidades);

export interface MedidaFormatada {
  valor: string;
  unidade: string;
  textoAcessivel: string;
}

export function interpretarCodigoWmo(codigo: number): { condicao: CondicaoClima; descricao: string } {
  if (codigo === 0) return { condicao: 'limpo', descricao: 'Céu limpo' };
  if (codigo === 1 || codigo === 2) return { condicao: 'parcialmente_nublado', descricao: 'Parcialmente nublado' };
  if (codigo === 3) return { condicao: 'nublado', descricao: 'Nublado' };
  if (codigo === 45 || codigo === 48) return { condicao: 'neblina', descricao: 'Neblina' };
  if (codigo >= 51 && codigo <= 57) return { condicao: 'garoa', descricao: 'Garoa' };
  if (codigo === 61 || codigo === 80) return { condicao: 'chuva_fraca', descricao: 'Chuva fraca' };
  if (codigo === 63 || codigo === 66 || codigo === 81) return { condicao: 'chuva', descricao: 'Chuva moderada' };
  if (codigo === 65 || codigo === 67 || codigo === 82) return { condicao: 'chuva_forte', descricao: 'Chuva forte' };
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) {
    return { condicao: 'neve', descricao: 'Neve ou granizo' };
  }
  if (codigo === 95) return { condicao: 'tempestade', descricao: 'Tempestade com raios' };
  if (codigo === 96 || codigo === 99) return { condicao: 'granizo', descricao: 'Tempestade com granizo' };
  return { condicao: 'parcialmente_nublado', descricao: 'Tempo variável' };
}

interface RespostaOpenMeteo {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
    wind_direction_10m?: number;
  };
  hourly?: {
    time?: string[];
    wind_speed_10m?: number[];
    wind_gusts_10m?: number[];
    wind_direction_10m?: number[];
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
    wind_speed_10m_max?: number[];
    wind_gusts_10m_max?: number[];
  };
}

function nomeDiaCurto(dataIso: string, indice: number): string {
  if (indice === 0) return 'Hoje';
  if (indice === 1) return 'Amanhã';
  const curto = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(`${dataIso}T12:00:00Z`))
    .replace('.', '');
  return curto.charAt(0).toUpperCase() + curto.slice(1);
}

function normalizarIsoPelotas(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(iso)) return `${iso}:00-03:00`;
  return iso;
}

export async function buscarClimaOpenMeteo(local: LocalClima): Promise<Previsao> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(local.lat))}` +
    `&longitude=${encodeURIComponent(String(local.lng))}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m' +
    '&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max' +
    '&timezone=America%2FSao_Paulo&forecast_days=4';

  const json = await obterJsonExterno<RespostaOpenMeteo>(url, { timeoutMs: 8000 });
  const c = json.current;
  const d = json.daily;
  if (!c || !d || !d.time?.length || !c.time || !Number.isFinite(Date.parse(normalizarIsoPelotas(c.time))) ||
      ![c.wind_speed_10m, c.wind_gusts_10m, c.wind_direction_10m, c.temperature_2m].every(Number.isFinite)) {
    throw new Error('Resposta de clima incompleta.');
  }

  const codigoAtual = c.weather_code ?? 0;
  const interpAtual = interpretarCodigoWmo(codigoAtual);

  const dias: DiaPrevisao[] = d.time.slice(0, 3).map((data, i) => {
    const cod = d.weather_code?.[i] ?? codigoAtual;
    const interp = interpretarCodigoWmo(cod);
    return {
      data,
      rotulo: nomeDiaCurto(data, i),
      condicao: interp.condicao,
      descricao: interp.descricao,
      tempMinC: d.temperature_2m_min?.[i] ?? 0,
      tempMaxC: d.temperature_2m_max?.[i] ?? 0,
      chuvaMm: d.precipitation_sum?.[i] ?? 0,
      probChuvaPct: d.precipitation_probability_max?.[i] ?? 0,
      ventoMaxKmh: d.wind_speed_10m_max?.[i] ?? 0,
      rajadaMaxKmh: d.wind_gusts_10m_max?.[i] ?? 0,
    };
  });

  const horasLista = json.hourly?.time ?? [];
  const agoraRefMs = c.time ? Date.parse(normalizarIsoPelotas(c.time)) : Date.now();
  const proximasHorasVento: HoraVento[] = [];
  if (horasLista.length > 0) {
    const futuras = horasLista
      .map((em, idx) => ({ em: normalizarIsoPelotas(em), idx }))
      .filter(({ em }) => {
        const ms = Date.parse(em);
        return Number.isFinite(ms) && ms >= agoraRefMs;
      })
      .slice(0, 12);

    const amostras: HoraVento[] = futuras.filter(({ idx }) => [json.hourly?.wind_speed_10m?.[idx], json.hourly?.wind_gusts_10m?.[idx], json.hourly?.wind_direction_10m?.[idx]].every(Number.isFinite)).map(({ em, idx }) => {
      const vento = json.hourly?.wind_speed_10m?.[idx] ?? c.wind_speed_10m ?? 0;
      const rajada = json.hourly?.wind_gusts_10m?.[idx] ?? vento;
      const direcao = json.hourly?.wind_direction_10m?.[idx] ?? c.wind_direction_10m ?? 0;
      return {
        em,
        ventoKmh: Math.round(vento),
        rajadaKmh: Math.round(Math.max(vento, rajada)),
        direcaoGraus: Math.round(direcao),
      };
    });

    if (amostras.length <= 6) {
      proximasHorasVento.push(...amostras);
    } else {
      for (let j = 0; j < amostras.length && proximasHorasVento.length < 6; j += 2) {
        const bloco = amostras.slice(j, j + 2);
        const pico = bloco.reduce((melhor, atual) => (atual.rajadaKmh > melhor.rajadaKmh ? atual : melhor), bloco[0]);
        proximasHorasVento.push(pico);
      }
    }
  }

  const chuvaHojeMm = Math.max(c.precipitation ?? 0, dias[0]?.chuvaMm ?? 0);
  const atual: ClimaAtual = {
    temperaturaC: c.temperature_2m ?? 0,
    sensacaoC: c.apparent_temperature ?? c.temperature_2m ?? 0,
    umidadePct: Math.round(c.relative_humidity_2m ?? 0),
    ventoKmh: c.wind_speed_10m ?? 0,
    rajadaKmh: c.wind_gusts_10m ?? c.wind_speed_10m ?? 0,
    direcaoVentoGraus: typeof c.wind_direction_10m === 'number' ? Math.round(c.wind_direction_10m) : undefined,
    chuvaMm: chuvaHojeMm,
    codigoWmo: codigoAtual,
    condicao: interpAtual.condicao,
    descricao: interpAtual.descricao,
    ehDia: (c.is_day ?? 1) === 1,
  };

  const rajadaHoje = Math.max(atual.rajadaKmh, dias[0]?.rajadaMaxKmh ?? 0);
  const resumoDia = (dia?: DiaPrevisao) =>
    dia && dia.chuvaMm >= 0.5
      ? `${dia.chuvaMm.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mm`
      : 'Sem chuva';

  return {
    atualizadoEm: normalizarIsoPelotas(c.time),
    local,
    fonte: 'open-meteo',
    atual,
    dias,
    proximasHorasVento,
    itens: [
      { rotulo: 'Vento hoje', valor: `${Math.round(rajadaHoje)} km/h` },
      { rotulo: `Chuva ${dias[1]?.rotulo.toLowerCase() ?? 'amanhã'}`, valor: resumoDia(dias[1]) },
      { rotulo: dias[2]?.rotulo ?? 'Depois', valor: resumoDia(dias[2]) },
    ],
  };
}

export function formatarTemperatura(celsius: number, unidade: UnidadeTemp): MedidaFormatada {
  if (unidade === 'F') {
    const f = Math.round((celsius * 9) / 5 + 32);
    return { valor: String(f), unidade: '°F', textoAcessivel: `${f} graus Fahrenheit` };
  }
  const c = Math.round(celsius);
  return { valor: String(c), unidade: '°C', textoAcessivel: `${c} graus Celsius` };
}

export function formatarVento(kmh: number, unidade: UnidadeVento): MedidaFormatada {
  if (unidade === 'ms') {
    const ms = (kmh / 3.6).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return { valor: ms, unidade: 'm/s', textoAcessivel: `${ms} metros por segundo` };
  }
  if (unidade === 'mph') {
    const mph = Math.round(kmh * 0.621371);
    return { valor: String(mph), unidade: 'mph', textoAcessivel: `${mph} milhas por hora` };
  }
  const v = Math.round(kmh);
  return { valor: String(v), unidade: 'km/h', textoAcessivel: `${v} quilômetros por hora` };
}

export function formatarChuva(mm: number, unidadeVento: UnidadeVento): MedidaFormatada {
  if (unidadeVento === 'mph') {
    const pol = mm / 25.4;
    const valor =
      pol < 0.01 ? '0' : pol.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return { valor, unidade: 'pol', textoAcessivel: `${valor} polegadas` };
  }
  if (mm < 0.1) {
    return { valor: '0', unidade: 'mm', textoAcessivel: '0 milímetros' };
  }
  const valor =
    mm < 10
      ? mm.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : String(Math.round(mm));
  return { valor, unidade: 'mm', textoAcessivel: `${valor} milímetros` };
}

const PONTOS_VENTO = [
  { sigla: 'N', nome: 'Norte' },
  { sigla: 'NE', nome: 'Nordeste' },
  { sigla: 'L', nome: 'Leste' },
  { sigla: 'SE', nome: 'Sudeste' },
  { sigla: 'S', nome: 'Sul' },
  { sigla: 'SO', nome: 'Sudoeste' },
  { sigla: 'O', nome: 'Oeste' },
  { sigla: 'NO', nome: 'Noroeste' },
] as const;

export function rosaDosVentos(graus = 0): {
  sigla: string;
  nome: string;
  paraOnde: string;
  grausOrigem: number;
  grausFluxo: number;
} {
  const norm = ((Math.round(graus) % 360) + 360) % 360;
  const idx = Math.round(norm / 45) % 8;
  const oposto = (idx + 4) % 8;
  return {
    sigla: PONTOS_VENTO[idx].sigla,
    nome: PONTOS_VENTO[idx].nome,
    paraOnde: PONTOS_VENTO[oposto].nome,
    grausOrigem: norm,
    grausFluxo: (norm + 180) % 360,
  };
}

export interface ClassificacaoVento {
  nivel: 'normal' | 'atencao' | 'forte' | 'severo';
  rotulo: string;
  resumo: string;
  chipClass: string;
}

export function classificarVento(ventoKmh: number, rajadaKmh: number): ClassificacaoVento {
  const pico = Math.max(ventoKmh, rajadaKmh);
  if (pico >= 90) {
    return {
      nivel: 'severo',
      rotulo: 'Vendaval severo',
      resumo: 'Alto risco de queda de árvores e destelhamento. Fique em local fechado, longe de janelas.',
      chipClass: 'chip--severo',
    };
  }
  if (pico >= 60) {
    return {
      nivel: 'forte',
      rotulo: 'Rajadas fortes',
      resumo: 'Risco de queda de galhos, placas e danos em telhados leves. Recolha objetos soltos.',
      chipClass: 'chip--alto',
    };
  }
  if (pico >= 35) {
    return {
      nivel: 'atencao',
      rotulo: 'Vento de atenção',
      resumo: 'Vento moderado a forte. Atenção perto da orla, árvores antigas e estruturas leves.',
      chipClass: 'chip--medio',
    };
  }
  return {
    nivel: 'normal',
    rotulo: 'Vento normal',
    resumo: 'Sem indicativo de rajadas fortes no momento. Acompanhe os avisos oficiais.',
    chipClass: 'chip--sucesso',
  };
}

export function ventoEmpurraLagoa(graus = 0, rajadaKmh = 0): boolean {
  const norm = ((graus % 360) + 360) % 360;
  return rajadaKmh >= 35 && norm >= 110 && norm <= 245;
}
