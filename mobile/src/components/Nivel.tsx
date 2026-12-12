import type { NivelAlerta } from '../tipos';

/** Rótulos escritos dos níveis (design.md §5.2). */
export const ROTULO_NIVEL: Record<NivelAlerta, string> = {
  informativo: 'Informativo',
  atencao: 'Atenção',
  severo: 'Alerta severo',
  extremo: 'Alerta extremo',
};

/**
 * Ícone do nível: cada nível tem uma forma diferente (círculo, triângulo, losango, octógono),
 * além da cor e do texto. Decorativo: o nível vem sempre escrito ao lado.
 */
export function IconeNivel({ nivel, tamanho = 24 }: { nivel: NivelAlerta; tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0 }}
    >
      {nivel === 'informativo' && (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </>
      )}
      {nivel === 'atencao' && (
        <>
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </>
      )}
      {nivel === 'severo' && (
        <>
          <path d="M12 2 22 12 12 22 2 12Z" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </>
      )}
      {nivel === 'extremo' && (
        <>
          <path d="M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </>
      )}
    </svg>
  );
}

/** Faixa colorida do nível: a única parte da tela com cor forte. */
export function FaixaNivel({ nivel, texto }: { nivel: NivelAlerta; texto: string }) {
  return (
    <div class={`faixa-nivel faixa-nivel--${nivel}`}>
      <IconeNivel nivel={nivel} />
      <span>{texto}</span>
    </div>
  );
}
