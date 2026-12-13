import { Contrast, Moon, Sun } from 'lucide-preact';
import { salvarTema, type TipoTema, useTema } from '../lib/tema';

const OPCOES: { id: TipoTema; rotulo: string; Icone: typeof Sun }[] = [
  { id: 'claro', rotulo: 'Claro', Icone: Sun },
  { id: 'escuro', rotulo: 'Escuro', Icone: Moon },
  { id: 'alto-contraste', rotulo: 'Alto contraste', Icone: Contrast },
];

export function SeletorTema() {
  const tema = useTema();
  return (
    <section class="cartao tema-caixa" aria-labelledby="t-tema">
      <div class="tema-caixa__cab">
        <h2 id="t-tema" class="tema-caixa__titulo titulo-secao">
          Aparência da tela
        </h2>
        <span class="legenda-texto">Modo escuro economiza bateria quando falta energia.</span>
      </div>
      <div class="tema-opcoes" role="group" aria-label="Escolha o tema da tela">
        {OPCOES.map(({ id, rotulo, Icone }) => (
          <button
            key={id}
            type="button"
            class="tema-btn"
            aria-pressed={tema === id}
            onClick={() => salvarTema(id)}
          >
            <Icone size={18} aria-hidden="true" />
            <span>{rotulo}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
