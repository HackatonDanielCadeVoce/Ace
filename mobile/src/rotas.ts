/**
 * Roteador por hash (#/mapa). Funciona em qualquer hospedagem estática e sem internet,
 * sem configurar o servidor.
 */
import { useEffect, useState } from 'preact/hooks';

export interface Rota {
  caminho: string;
  params: URLSearchParams;
}

function lerRota(): Rota {
  const bruto = location.hash.replace(/^#/, '') || '/';
  const [caminho, busca = ''] = bruto.split('?');
  return { caminho: caminho || '/', params: new URLSearchParams(busca) };
}

export function useRota(): Rota {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const f = () => setRota(lerRota());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return rota;
}

/** Link interno: href="#/mapa". */
export const href = (caminho: string) => `#${caminho}`;

export function navegar(caminho: string, substituir = false): void {
  if (substituir) {
    history.replaceState(null, '', `#${caminho}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = caminho;
  }
}
