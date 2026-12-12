import type { MapLayer } from "@/data/map-demo";

interface IllustrativeMapProps {
  layer: MapLayer;
}

function SheltersLayer() {
  return (
    <g className="map-overlay">
      {[
        [260, 165],
        [270, 320],
        [520, 330],
        [540, 95],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <circle cx="0" cy="0" r="15" fill="#0B4F9C" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M-7 2 0-4l7 6v6H-7z" fill="#FFFFFF" />
        </g>
      ))}
    </g>
  );
}

function FloodRiskLayer() {
  return (
    <g className="map-overlay">
      <path
        d="M470 320c40-20 85-10 115 15-10 40 5 75-20 105-45 8-83-10-103-38-10-27-7-62 8-82Z"
        fill="url(#map-risk-high)"
        stroke="#B34700"
        strokeWidth="3"
      />
      <path
        d="M510 70c30-15 65-5 80 20 0 30-15 50-42 48-23-4-43-26-42-46Z"
        fill="url(#map-risk-high)"
        stroke="#B34700"
        strokeWidth="3"
      />
      <path
        d="M70 420c60-25 120-35 180-20 50 10 90 5 115 25-35 20-115 20-185 22-50 0-85-7-110-27Z"
        fill="url(#map-risk-medium)"
        stroke="#8A6A00"
        strokeWidth="2.5"
      />
      <path
        d="M385 200c20-10 40-2 47 15-4 20-22 30-40 23-12-10-14-28-7-38Z"
        fill="url(#map-risk-medium)"
        stroke="#8A6A00"
        strokeWidth="2.5"
      />
    </g>
  );
}

function WindLayer() {
  return (
    <g className="map-overlay">
      <path
        d="M0 520V360L560 0h240v150L210 520Z"
        fill="#F7C948"
        fillOpacity="0.28"
        stroke="#8A6A00"
        strokeDasharray="10 8"
        strokeWidth="2.5"
      />
      {[ [90, 430], [300, 300], [510, 170] ].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(-33)`}>
          <path d="M0 0h70m-14-12 16 12-16 12" fill="none" stroke="#14202E" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" />
        </g>
      ))}
      <text
        fill="#14202E"
        fontSize="17"
        fontWeight="700"
        paintOrder="stroke"
        stroke="#FFFFFF"
        strokeLinejoin="round"
        strokeWidth="6"
        textAnchor="middle"
        x="405"
        y="236"
      >
        Rajadas de até 90 km/h
      </text>
    </g>
  );
}

function ReportsLayer() {
  const points = [
    [123, 243], [143, 203], [103, 263], [373, 323],
    [353, 363], [393, 338], [233, 273], [513, 343],
    [541, 305], [223, 393], [268, 118], [553, 103],
  ];

  return (
    <g className="map-overlay">
      {points.map(([x, y]) => (
        <rect
          fill="#14202E"
          height="14"
          key={`${x}-${y}`}
          stroke="#FFFFFF"
          strokeWidth="2"
          width="14"
          x={x}
          y={y}
        />
      ))}
    </g>
  );
}

function DamageLayer() {
  const damage = [
    [120, 166, 52, 142],
    [370, 292, 46, 118],
    [545, 250, 40, 96],
    [250, 258, 30, 61],
    [215, 382, 26, 48],
    [250, 108, 22, 29],
    [600, 40, 18, 18],
  ];

  return (
    <g className="map-overlay">
      {damage.map(([cx, cy, radius, count]) => (
        <g key={`${cx}-${cy}`}>
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="#B34700"
            fillOpacity="0.35"
            stroke="#B34700"
            strokeWidth="2.5"
          />
          <text
            fill="#14202E"
            fontSize="16"
            fontWeight="700"
            textAnchor="middle"
            x={cx}
            y={cy + 6}
          >
            {count}
          </text>
        </g>
      ))}
    </g>
  );
}

export function IllustrativeMap({ layer }: IllustrativeMapProps) {
  return (
    <div className="illustrative-map-frame">
      <svg
        aria-label={`Mapa ilustrativo de Pelotas: camada ${layer.label}. Consulte a lista equivalente abaixo.`}
        className="illustrative-map"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox="0 0 800 520"
      >
        <defs>
          <pattern
            height="10"
            id="map-risk-high"
            patternTransform="rotate(45)"
            patternUnits="userSpaceOnUse"
            width="10"
          >
            <rect fill="#F3C7A6" height="10" width="10" />
            <path d="M0 0v10" stroke="#B34700" strokeWidth="4" />
          </pattern>
          <pattern
            height="10"
            id="map-risk-medium"
            patternUnits="userSpaceOnUse"
            width="10"
          >
            <rect fill="#FBE7AE" height="10" width="10" />
            <circle cx="5" cy="5" fill="#8A6A00" r="1.8" />
          </pattern>
        </defs>
        <rect fill="#EEF1F4" height="520" width="800" />
        <path
          d="M610 0h190v520H560c40-60-15-100 25-160 35-60-20-120 15-180 25-60-10-120 10-180Z"
          fill="#C9DCF0"
        />
        <text fill="#0A2E5C" fontSize="20" fontWeight="700" textAnchor="middle" x="705" y="250">
          Lagoa
        </text>
        <text fill="#0A2E5C" fontSize="20" fontWeight="700" textAnchor="middle" x="705" y="274">
          dos Patos
        </text>
        <path
          d="M0 455c120-10 220 15 330 5 100-10 170 15 238 6"
          fill="none"
          stroke="#C9DCF0"
          strokeWidth="28"
        />
        <text fill="#0A2E5C" fontSize="16" x="120" y="500">Canal São Gonçalo</text>
        <path
          d="M330 0c20 80 70 140 100 210s40 120 70 170 40 60 60 82"
          fill="none"
          stroke="#C9DCF0"
          strokeWidth="10"
        />
        <text fill="#0A2E5C" fontSize="14" transform="rotate(62 455 120)" x="455" y="120">
          Arroio Pelotas
        </text>
        <text className="map-neighborhood" textAnchor="middle" x="250" y="300">Centro</text>
        <text className="map-neighborhood" textAnchor="middle" x="120" y="230">Fragata</text>
        <text className="map-neighborhood" textAnchor="middle" x="250" y="140">Três Vendas</text>
        <text className="map-neighborhood" textAnchor="middle" x="370" y="350">Areal</text>
        <text className="map-neighborhood" textAnchor="middle" x="215" y="420">São Gonçalo</text>
        <text className="map-neighborhood" textAnchor="middle" x="545" y="300">Laranjal</text>
        <text className="map-neighborhood" textAnchor="middle" x="535" y="60">Colônia Z3</text>
        {layer.id === "shelters" && <SheltersLayer />}
        {layer.id === "flood" && <FloodRiskLayer />}
        {layer.id === "wind" && <WindLayer />}
        {layer.id === "reports" && <ReportsLayer />}
        {layer.id === "damage" && <DamageLayer />}
      </svg>
    </div>
  );
}
