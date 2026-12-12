import cenarioPelotas from './cenario-pelotas.json';

export { cenarioPelotas };

export const coresDaAgua = {
  rasa: '#67e8f9',
  media: '#0ea5e9',
  profunda: '#1d4ed8',
  pluvial: '#c084fc',
};

export function corDaAgua(profundidade: number, origem: number): string {
  if (origem === 1) return coresDaAgua.pluvial;
  if (profundidade >= 1.1) return coresDaAgua.profunda;
  return profundidade >= 0.45 ? coresDaAgua.media : coresDaAgua.rasa;
}

export function corDaFrequencia(frequencia: number): string {
  if (frequencia >= 0.75) return '#ef4444';
  if (frequencia >= 0.45) return '#f97316';
  return frequencia >= 0.2 ? '#f59e0b' : '#10b981';
}

export const corDaVia = (situacao: string) => (situacao === 'blocked' ? '#a1140f' : '#8a6a00');
export const textoDaVia = (situacao: string) =>
  situacao === 'blocked' ? 'Pode ficar bloqueado' : 'Passagem pode ficar difícil';
