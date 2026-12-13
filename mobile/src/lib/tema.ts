/**
 * Preferência de aparência da tela (claro, escuro OLED para economia de bateria, alto contraste).
 */
import { gravar, ler, useSalvo } from '../armazenamento';
import { aplicarStatusBarTema, type TipoTema } from './nativo';

export type { TipoTema };

const CHAVE_TEMA = 'tema';

const META_COR_TEMA: Record<TipoTema, string> = {
  claro: '#0A2E5C',
  escuro: '#081A33',
  'alto-contraste': '#000000',
};

export function lerTema(): TipoTema {
  return ler<TipoTema>(CHAVE_TEMA, 'claro');
}

export function aplicarTema(tema: TipoTema): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.tema = tema;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = META_COR_TEMA[tema];
  }
  aplicarStatusBarTema(tema);
}

export function iniciarTema(): void {
  const salvo = ler<TipoTema | null>(CHAVE_TEMA, null);
  if (salvo) {
    aplicarTema(salvo);
    return;
  }
  const prefereAltoContraste =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-contrast: more)').matches;
  aplicarTema(prefereAltoContraste ? 'alto-contraste' : 'claro');
}

export function salvarTema(tema: TipoTema): void {
  gravar(CHAVE_TEMA, tema);
  aplicarTema(tema);
}

export function useTema(): TipoTema {
  return useSalvo<TipoTema>(CHAVE_TEMA, 'claro');
}
