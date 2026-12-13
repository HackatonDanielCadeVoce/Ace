import type { CondicaoClima } from '../tipos';

interface Props {
  condicao: CondicaoClima;
  ehDia?: boolean;
  tamanho?: number;
}

/** Ícone vetorial multi-tom para condições meteorológicas (100% offline). */
export function SimboloClima({ condicao, ehDia = true, tamanho = 48 }: Props) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
      class="simbolo-clima"
    >
      {renderizarCena(condicao, ehDia)}
    </svg>
  );
}

function Sol({ cx = 32, cy = 32, r = 12 }: { cx?: number; cy?: number; r?: number }) {
  const raios = [0, 45, 90, 135, 180, 225, 270, 315];
  const ri = r + 4;
  const ro = r + 8;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#F59E0B" />
      <circle cx={cx} cy={cy} r={r - 3} fill="#FBBF24" />
      {raios.map((ang) => {
        const rad = (ang * Math.PI) / 180;
        return (
          <line
            key={ang}
            x1={cx + Math.cos(rad) * ri}
            y1={cy + Math.sin(rad) * ri}
            x2={cx + Math.cos(rad) * ro}
            y2={cy + Math.sin(rad) * ro}
            stroke="#F59E0B"
            stroke-width="3"
            stroke-linecap="round"
          />
        );
      })}
    </g>
  );
}

function Lua({ x = 22, y = 14, escala = 1 }: { x?: number; y?: number; escala?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${escala})`}>
      <path
        d="M15 2C8.4 2 3 7.4 3 14s5.4 12 12 12c3.8 0 7.2-1.8 9.4-4.5-1.1.3-2.2.5-3.4.5-6.1 0-11-4.9-11-11 0-3.4 1.5-6.5 4-8.5C14.3 2.2 14.7 2 15 2Z"
        fill="var(--clima-lua, #1E3A8A)"
      />
      <circle cx="24" cy="6" r="1.5" fill="#F59E0B" />
      <circle cx="27" cy="12" r="1.1" fill="#F59E0B" />
    </g>
  );
}

function Nuvem({
  cor = '#E2E8F0',
  borda = '#64748B',
  y = 0,
}: {
  cor?: string;
  borda?: string;
  y?: number;
}) {
  return (
    <path
      transform={`translate(0, ${y})`}
      d="M20 44h26a9 9 0 0 0 1.4-17.9A12.5 12.5 0 0 0 23.2 21 10 10 0 0 0 20 44Z"
      fill={cor}
      stroke={borda}
      stroke-width="2.2"
      stroke-linejoin="round"
    />
  );
}

function Gotas({ quantidade }: { quantidade: 2 | 3 | 4 }) {
  const xs = quantidade === 2 ? [25, 37] : quantidade === 3 ? [22, 32, 42] : [20, 28, 36, 44];
  return (
    <g stroke="var(--clima-precipitacao, #0B4F9C)" stroke-width="3.5" stroke-linecap="round">
      {xs.map((x, idx) => (
        <line key={x} x1={x} y1={48} x2={x - 2} y2={idx % 2 === 0 ? 56 : 54} />
      ))}
    </g>
  );
}

function renderizarCena(condicao: CondicaoClima, ehDia: boolean) {
  switch (condicao) {
    case 'limpo':
      return ehDia ? <Sol cx={32} cy={32} r={13} /> : <Lua x={18} y={16} escala={1.25} />;

    case 'parcialmente_nublado':
      return (
        <>
          {ehDia ? <Sol cx={22} cy={23} r={9} /> : <Lua x={12} y={10} escala={0.95} />}
          <Nuvem cor="#F1F5F9" borda="#475569" y={2} />
        </>
      );

    case 'nublado':
      return (
        <>
          <path
            d="M27 33h21a7 7 0 0 0 1-13.9A9.5 9.5 0 0 0 30.5 15 7.5 7.5 0 0 0 27 33Z"
            fill="#CBD5E1"
            stroke="#64748B"
            stroke-width="2"
          />
          <Nuvem cor="#E2E8F0" borda="#475569" y={4} />
        </>
      );

    case 'neblina':
      return (
        <>
          <Nuvem cor="#E2E8F0" borda="#64748B" y={-4} />
          <g stroke="var(--clima-neblina, #64748B)" stroke-width="3.5" stroke-linecap="round">
            <line x1="16" y1="45" x2="48" y2="45" />
            <line x1="20" y1="51" x2="44" y2="51" />
            <line x1="18" y1="57" x2="42" y2="57" />
          </g>
        </>
      );

    case 'garoa':
      return (
        <>
          <Nuvem cor="#E2E8F0" borda="#475569" y={-3} />
          <g fill="var(--clima-precipitacao, #0B4F9C)">
            <circle cx="24" cy="48" r="2.5" />
            <circle cx="33" cy="52" r="2.5" />
            <circle cx="41" cy="48" r="2.5" />
          </g>
        </>
      );

    case 'chuva_fraca':
      return (
        <>
          <Nuvem cor="#E2E8F0" borda="#475569" y={-3} />
          <Gotas quantidade={2} />
        </>
      );

    case 'chuva':
      return (
        <>
          <Nuvem cor="#CBD5E1" borda="#334155" y={-3} />
          <Gotas quantidade={3} />
        </>
      );

    case 'chuva_forte':
      return (
        <>
          <Nuvem cor="var(--clima-nuvem-densa, #94A3B8)" borda="var(--clima-contorno, #1E293B)" y={-3} />
          <Gotas quantidade={4} />
        </>
      );

    case 'tempestade':
      return (
        <>
          <Nuvem cor="var(--clima-nuvem-densa, #94A3B8)" borda="var(--clima-contorno, #1E293B)" y={-4} />
          <polygon points="34,37 26,49 32,49 29,59 41,45 35,45" fill="#F59E0B" stroke="#B45309" stroke-width="1" />
          <line x1="21" y1="45" x2="19" y2="53" stroke="var(--clima-precipitacao, #0B4F9C)" stroke-width="3.5" stroke-linecap="round" />
          <line x1="44" y1="45" x2="42" y2="53" stroke="var(--clima-precipitacao, #0B4F9C)" stroke-width="3.5" stroke-linecap="round" />
        </>
      );

    case 'granizo':
      return (
        <>
          <Nuvem cor="var(--clima-nuvem-densa, #94A3B8)" borda="var(--clima-contorno, #1E293B)" y={-4} />
          <polygon points="34,37 27,48 32,48 30,57 40,45 35,45" fill="#F59E0B" stroke="#B45309" stroke-width="1" />
          <circle cx="21" cy="50" r="2.8" fill="#BAE6FD" stroke="var(--clima-precipitacao, #0B4F9C)" stroke-width="1.5" />
          <circle cx="43" cy="50" r="2.8" fill="#BAE6FD" stroke="var(--clima-precipitacao, #0B4F9C)" stroke-width="1.5" />
        </>
      );

    case 'neve':
      return (
        <>
          <Nuvem cor="#E2E8F0" borda="#475569" y={-3} />
          <g stroke="var(--clima-precipitacao, #0B4F9C)" stroke-width="2" stroke-linecap="round">
            <path d="M23 47v6m-3-3h6" />
            <path d="M33 50v6m-3-3h6" />
            <path d="M42 47v6m-3-3h6" />
          </g>
        </>
      );
  }
}
