import { X } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';

interface Aviso {
  id: number;
  texto: string;
}

let proximo = 1;
const ouvintes = new Set<(a: Aviso) => void>();

/** Mostra uma confirmação curta (toast). Fica ao menos 6 s e pode ser fechada. */
export function avisar(texto: string): void {
  const a = { id: proximo++, texto };
  ouvintes.forEach((f) => f(a));
}

const DURACAO_MS = 7000;

/**
 * Área de avisos. A região aria-live existe desde o início (vazia) para que
 * os leitores de tela anunciem cada aviso novo.
 */
export function Avisos() {
  const [lista, setLista] = useState<Aviso[]>([]);

  useEffect(() => {
    const f = (a: Aviso) => {
      setLista((l) => [...l.slice(-2), a]);
      setTimeout(() => setLista((l) => l.filter((x) => x.id !== a.id)), DURACAO_MS);
    };
    ouvintes.add(f);
    return () => ouvintes.delete(f);
  }, []);

  return (
    <div class="avisos" role="status" aria-live="polite">
      {lista.map((a) => (
        <div class="aviso" key={a.id}>
          <p>{a.texto}</p>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => setLista((l) => l.filter((x) => x.id !== a.id))}
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
