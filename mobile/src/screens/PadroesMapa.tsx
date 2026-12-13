export function PadroesMapa() {
  return (
    <svg class="mapa-padroes" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="mapa-hachura-laranja" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="var(--fase-durante-bg)" />
          <path d="M0 4h8" stroke="var(--fase-durante-fg)" stroke-width="1.3" />
        </pattern>
        <pattern id="mapa-hachura-cruzada" patternUnits="userSpaceOnUse" width="8" height="8">
          <rect width="8" height="8" fill="var(--fase-durante-bg)" />
          <path d="M0 0l8 8M8 0L0 8" stroke="var(--fase-durante-fg)" stroke-width="1.4" />
        </pattern>
        <pattern id="mapa-hachura-vento" patternUnits="userSpaceOnUse" width="10" height="10" patternTransform="rotate(-35)">
          <rect width="10" height="10" fill="rgba(249, 207, 19, 0.22)" />
          <path d="M0 5h10" stroke="#92400e" stroke-width="1.6" />
        </pattern>
      </defs>
    </svg>
  );
}
