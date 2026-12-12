export function PadroesMapa() {
  return (
    <svg class="mapa-padroes" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="mapa-hachura-neutra" patternUnits="userSpaceOnUse" width="8" height="8">
          <rect width="8" height="8" fill="var(--superficie)" />
          <circle cx="4" cy="4" r="1.1" fill="var(--texto-3)" />
        </pattern>
        <pattern id="mapa-hachura-azul" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="var(--azul-100)" />
          <path d="M0 4h8" stroke="var(--azul-700)" stroke-width="1.2" />
        </pattern>
        <pattern id="mapa-hachura-laranja" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="var(--fase-durante-bg)" />
          <path d="M0 4h8" stroke="var(--fase-durante-fg)" stroke-width="1.3" />
        </pattern>
        <pattern id="mapa-hachura-cruzada" patternUnits="userSpaceOnUse" width="8" height="8">
          <rect width="8" height="8" fill="var(--fase-durante-bg)" />
          <path d="M0 0l8 8M8 0L0 8" stroke="var(--fase-durante-fg)" stroke-width="1.4" />
        </pattern>
      </defs>
    </svg>
  );
}
