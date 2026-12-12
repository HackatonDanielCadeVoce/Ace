import cenarioPelotas from './cenario-pelotas.json';

export { cenarioPelotas };

export type CamadaCenario = 'agua' | 'areas' | 'acessos';
export type CamadasCenario = Record<CamadaCenario, boolean>;

export const coresDaAgua = {
  rasa: '#a2bfdb',
  media: '#5589bc',
  profunda: '#0b4f9c',
  pluvial: '#5f6b7a',
};

export function corDaAgua(profundidade: number, origem: number): string {
  if (origem === 1) return coresDaAgua.pluvial;
  if (profundidade >= 1.1) return coresDaAgua.profunda;
  return profundidade >= 0.45 ? coresDaAgua.media : coresDaAgua.rasa;
}

export function padraoDaFrequencia(frequencia: number): string {
  if (frequencia >= 0.75) return 'url(#mapa-hachura-cruzada)';
  if (frequencia >= 0.45) return 'url(#mapa-hachura-laranja)';
  return frequencia >= 0.2 ? 'url(#mapa-hachura-azul)' : 'url(#mapa-hachura-neutra)';
}

export const corDaVia = (situacao: string) => (situacao === 'blocked' ? '#a1140f' : '#8a3b00');
export const textoDaVia = (situacao: string) =>
  situacao === 'blocked' ? 'Pode ficar bloqueado' : 'Passagem pode ficar difícil';
