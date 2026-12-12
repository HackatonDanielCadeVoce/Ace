import { CircleAlert } from 'lucide-preact';

type Props = {
  id: string;
  rotulo: string;
  ajuda?: string;
  erro?: string | null;
  valor: string;
  aoMudar: (v: string) => void;
  type?: 'text' | 'tel' | 'email';
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
  autoComplete?: string;
  placeholder?: string;
};

/** Campo de texto: rótulo visível acima, ajuda e erro em texto ligados por aria-describedby. */
export function Campo({
  id,
  rotulo,
  ajuda,
  erro,
  valor,
  aoMudar,
  type = 'text',
  inputMode,
  autoComplete,
  placeholder,
}: Props) {
  const idAjuda = ajuda ? `${id}-ajuda` : '';
  const idErro = erro ? `${id}-erro` : '';
  const descrito = [idAjuda, idErro].filter(Boolean).join(' ') || undefined;
  return (
    <div class="campo">
      <label class="campo__rotulo" for={id}>
        {rotulo}
      </label>
      {ajuda && (
        <span class="campo__ajuda" id={idAjuda}>
          {ajuda}
        </span>
      )}
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        placeholder={placeholder}
        class="campo__entrada"
        value={valor}
        aria-invalid={erro ? 'true' : undefined}
        aria-describedby={descrito}
        onInput={(e) => aoMudar((e.currentTarget as HTMLInputElement).value)}
      />
      {erro && (
        <p class="campo__erro" id={idErro}>
          <CircleAlert size={18} aria-hidden="true" />
          <span>{erro}</span>
        </p>
      )}
    </div>
  );
}
