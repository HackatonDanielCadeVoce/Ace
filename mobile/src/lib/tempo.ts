export interface TempoPelotas {
  consultadoEm: string;
  atualEm: string;
  intervaloMinutos: number;
  temperatura: number | null;
  precipitacao: number | null;
  vento: number | null;
  direcao: number | null;
  horas: { em: string; temperatura: number | null; precipitacao: number | null; chance: number | null; vento: number | null }[];
}

const valor = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) ? v : null;
export async function buscarTempo(): Promise<TempoPelotas> {
  const params = new URLSearchParams({
    latitude: '-31.77', longitude: '-52.34',
    current: 'temperature_2m,precipitation,wind_speed_10m,wind_direction_10m',
    hourly: 'temperature_2m,precipitation,precipitation_probability,wind_speed_10m',
    forecast_days: '2', timezone: 'America/Sao_Paulo', timeformat: 'unixtime',
    temperature_unit: 'celsius', wind_speed_unit: 'kmh', precipitation_unit: 'mm',
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Fonte meteorológica indisponível.');
  const data = await response.json();
  if (!data.current || !Number.isFinite(data.current.time) || !Array.isArray(data.hourly?.time)) throw new Error('Dados meteorológicos inválidos.');
  const c = data.current;
  return {
    consultadoEm: new Date().toISOString(), atualEm: new Date(c.time * 1000).toISOString(),
    intervaloMinutos: Number.isFinite(c.interval) && c.interval > 0 ? c.interval / 60 : 15,
    temperatura: valor(c.temperature_2m), precipitacao: valor(c.precipitation), vento: valor(c.wind_speed_10m), direcao: valor(c.wind_direction_10m),
    horas: data.hourly.time.flatMap((time: unknown, i: number) => typeof time === 'number' && time > c.time ? [{
      em: new Date(time * 1000).toISOString(), temperatura: valor(data.hourly.temperature_2m?.[i]), precipitacao: valor(data.hourly.precipitation?.[i]), chance: valor(data.hourly.precipitation_probability?.[i]), vento: valor(data.hourly.wind_speed_10m?.[i]),
    }] : []).slice(0, 3),
  };
}
