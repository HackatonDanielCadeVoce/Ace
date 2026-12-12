/**
 * Armazenamento local (localStorage) com aviso de mudança entre componentes.
 * Tudo o que a pessoa precisa sem internet fica aqui: último alerta, abrigos, previsão,
 * rascunho do laudo, pedidos (inclusive a fila de envio), login simulado e consentimento.
 */
import { useEffect, useState } from 'preact/hooks';

const PREFIXO = 'nexo:';
const ouvintes = new Map<string, Set<() => void>>();

export function ler<T>(chave: string, padrao: T): T {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave);
    return bruto === null ? padrao : (JSON.parse(bruto) as T);
  } catch {
    return padrao;
  }
}

/** Salva e avisa quem está ouvindo. Retorna false se o aparelho estiver sem espaço. */
export function gravar<T>(chave: string, valor: T): boolean {
  let ok = true;
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
  } catch {
    ok = false;
  }
  ouvintes.get(chave)?.forEach((f) => f());
  return ok;
}

export function apagar(chave: string): void {
  localStorage.removeItem(PREFIXO + chave);
  ouvintes.get(chave)?.forEach((f) => f());
}

export function ouvir(chave: string, f: () => void): () => void {
  if (!ouvintes.has(chave)) ouvintes.set(chave, new Set());
  ouvintes.get(chave)!.add(f);
  return () => ouvintes.get(chave)!.delete(f);
}

// Mudanças feitas em outra aba também atualizam a tela.
window.addEventListener('storage', (e) => {
  if (e.key?.startsWith(PREFIXO)) ouvintes.get(e.key.slice(PREFIXO.length))?.forEach((f) => f());
});

/** Hook: valor salvo, atualizado quando muda. */
export function useSalvo<T>(chave: string, padrao: T): T {
  const [valor, setValor] = useState<T>(() => ler(chave, padrao));
  useEffect(() => {
    setValor(ler(chave, padrao));
    return ouvir(chave, () => setValor(ler(chave, padrao)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return valor;
}

/** Hook: está com internet? */
export function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
