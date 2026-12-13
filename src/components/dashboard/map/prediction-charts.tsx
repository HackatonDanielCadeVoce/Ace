"use client";

import { useState } from "react";

import type {
  EngineClimateSeasonalityDto,
  EngineHidroSensPointDto,
  EngineMay2024DailyDto,
  EngineTrajectoryPointDto,
  LiveForecastDto,
} from "@/lib/engine-client";

interface PredictionChartsProps {
  trajectory: EngineTrajectoryPointDto[];
  currentHorizonHours: number;
  liveForecast: LiveForecastDto | null;
  seasonality: EngineClimateSeasonalityDto[];
  may2024Daily: EngineMay2024DailyDto[];
  hidrosensSeries: Record<string, EngineHidroSensPointDto[]>;
}

type ClimateTab = "forecast72h" | "seasonality" | "may2024";

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("pt-BR");
}

function formatDayShort(iso: string): string {
  const parts = iso.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
}

export function PredictionCharts({
  trajectory,
  currentHorizonHours,
  liveForecast,
  seasonality,
  may2024Daily,
  hidrosensSeries,
}: PredictionChartsProps) {
  const [climateTab, setClimateTab] = useState<ClimateTab>("forecast72h");

  return (
    <div className="nexo-charts-grid">
      <MonteCarloTrajectoryCard
        currentHorizonHours={currentHorizonHours}
        trajectory={trajectory}
      />
      <ClimateReferenceCard
        activeTab={climateTab}
        hidrosensSeries={hidrosensSeries}
        liveForecast={liveForecast}
        may2024Daily={may2024Daily}
        onTabChange={setClimateTab}
        seasonality={seasonality}
      />
    </div>
  );
}

function MonteCarloTrajectoryCard({
  trajectory,
  currentHorizonHours,
}: {
  trajectory: EngineTrajectoryPointDto[];
  currentHorizonHours: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 560;
  const h = 220;
  const pad = { top: 18, right: 18, bottom: 32, left: 54 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const maxY = Math.max(
    100,
    ...trajectory.map((t) => Math.max(t.exposed_p90, t.exposed_p50)),
  );
  const niceMaxY = Math.ceil(maxY / 1000) * 1000 || 1000;

  const xAt = (idx: number) =>
    pad.left +
    (trajectory.length > 1 ? (idx / (trajectory.length - 1)) * plotW : plotW / 2);
  const yAt = (val: number) => pad.top + plotH - (val / niceMaxY) * plotH;

  const pathFor = (getter: (p: EngineTrajectoryPointDto) => number) =>
    trajectory
      .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(getter(p)).toFixed(1)}`)
      .join(" ");

  const bandPolygon =
    trajectory.length > 1
      ? [
          ...trajectory.map(
            (p, i) => `${xAt(i).toFixed(1)},${yAt(p.exposed_p90).toFixed(1)}`,
          ),
          ...trajectory
            .slice()
            .reverse()
            .map((p, ri) => {
              const i = trajectory.length - 1 - ri;
              return `${xAt(i).toFixed(1)},${yAt(p.exposed_p10).toFixed(1)}`;
            }),
        ].join(" ")
      : "";

  const activePoint =
    hoverIdx !== null
      ? trajectory[hoverIdx]
      : trajectory.find((t) => t.horizon_hours === currentHorizonHours) ??
        trajectory[trajectory.length - 1];

  const curIdx = trajectory.findIndex(
    (t) => t.horizon_hours === currentHorizonHours,
  );

  return (
    <section className="dashboard-card nexo-chart-card">
      <div className="nexo-panel-header">
        <div>
          <h2 className="nexo-panel-title">
            Evolução Monte Carlo T+0h → T+72h
          </h2>
          <p className="nexo-panel-subtitle">
            Exposição estimada (p10 · p50 · p90) embasada em 36 anos ERA5
          </p>
        </div>
        <span className="nexo-badge nexo-badge-sim">Incerteza</span>
      </div>

      {activePoint && (
        <div className="nexo-chart-readout">
          <strong>{activePoint.label}:</strong>{" "}
          <span>p10 {fmtInt(activePoint.exposed_p10)}</span> ·{" "}
          <strong className="nexo-readout-p50">
            p50 {fmtInt(activePoint.exposed_p50)}
          </strong>{" "}
          · <span>p90 {fmtInt(activePoint.exposed_p90)} pess.</span>
        </div>
      )}

      <div className="nexo-svg-wrap">
        <svg
          aria-label="Gráfico de evolução Monte Carlo de T+0h a T+72h"
          className="nexo-chart-svg"
          viewBox={`0 0 ${w} ${h}`}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = niceMaxY * frac;
            const y = yAt(val);
            return (
              <g key={frac}>
                <line
                  stroke="#dbe5f1"
                  strokeDasharray={frac === 0 ? undefined : "3 3"}
                  x1={pad.left}
                  x2={w - pad.right}
                  y1={y}
                  y2={y}
                />
                <text
                  fill="#4a5a70"
                  fontSize="10.5"
                  textAnchor="end"
                  x={pad.left - 8}
                  y={y + 4}
                >
                  {fmtInt(val)}
                </text>
              </g>
            );
          })}

          {bandPolygon && (
            <polygon fill="rgba(168, 85, 247, 0.14)" points={bandPolygon} />
          )}

          {curIdx >= 0 && (
            <line
              stroke="#0b4f9c"
              strokeDasharray="4 3"
              strokeWidth="1.5"
              x1={xAt(curIdx)}
              x2={xAt(curIdx)}
              y1={pad.top}
              y2={pad.top + plotH}
            />
          )}

          {trajectory.length > 0 && (
            <>
              <path
                d={pathFor((p) => p.exposed_p90)}
                fill="none"
                stroke="#ef4444"
                strokeDasharray="4 4"
                strokeWidth="2"
              />
              <path
                d={pathFor((p) => p.exposed_p50)}
                fill="none"
                stroke="#7c3aed"
                strokeWidth="2.8"
              />
              <path
                d={pathFor((p) => p.exposed_p10)}
                fill="none"
                stroke="#0284c7"
                strokeDasharray="4 4"
                strokeWidth="2"
              />
            </>
          )}

          {trajectory.map((pt, idx) => (
            <g
              key={pt.label}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <circle
                cx={xAt(idx)}
                cy={yAt(pt.exposed_p50)}
                fill={pt.horizon_hours === currentHorizonHours ? "#0b4f9c" : "#7c3aed"}
                r={pt.horizon_hours === currentHorizonHours ? 5 : 3.5}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <text
                fill="#4a5a70"
                fontSize="10.5"
                textAnchor="middle"
                x={xAt(idx)}
                y={h - 10}
              >
                {pt.label}
              </text>
              <rect
                fill="transparent"
                height={plotH}
                width={plotW / Math.max(1, trajectory.length)}
                x={xAt(idx) - plotW / Math.max(2, trajectory.length * 2)}
                y={pad.top}
              />
            </g>
          ))}
        </svg>
      </div>

      <div className="nexo-chart-legend">
        <span>
          <i style={{ background: "#ef4444" }} /> p90 (severo)
        </span>
        <span>
          <i style={{ background: "#7c3aed" }} /> p50 (mediana)
        </span>
        <span>
          <i style={{ background: "#0284c7" }} /> p10 (ameno)
        </span>
      </div>
    </section>
  );
}

function ClimateReferenceCard({
  activeTab,
  onTabChange,
  liveForecast,
  seasonality,
  may2024Daily,
  hidrosensSeries,
}: {
  activeTab: ClimateTab;
  onTabChange: (tab: ClimateTab) => void;
  liveForecast: LiveForecastDto | null;
  seasonality: EngineClimateSeasonalityDto[];
  may2024Daily: EngineMay2024DailyDto[];
  hidrosensSeries: Record<string, EngineHidroSensPointDto[]>;
}) {
  const subtitles: Record<ClimateTab, string> = {
    forecast72h: liveForecast
      ? `${liveForecast.source_label} • Acumulado 72h: ${liveForecast.summary_72h.pelotas_rain_72h_total_mm.toFixed(1)} mm`
      : "Previsão gratuita Open-Meteo (Pelotas + montante Guaíba)",
    seasonality:
      "Climatologia ERA5 (1990–2025, 36 anos) cruzada com os 18 eventos do Atlas",
    may2024:
      "Reconstrução retrospectiva maio/2024: HidroSens bruto (datum pendente) + chuva ERA5",
  };

  return (
    <section className="dashboard-card nexo-chart-card">
      <div className="nexo-panel-header">
        <div className="nexo-mini-tabs" role="tablist">
          <button
            aria-selected={activeTab === "forecast72h"}
            className={`nexo-mini-tab ${activeTab === "forecast72h" ? "active" : ""}`}
            onClick={() => onTabChange("forecast72h")}
            role="tab"
            type="button"
          >
            Previsão 72h (Ao Vivo)
          </button>
          <button
            aria-selected={activeTab === "seasonality"}
            className={`nexo-mini-tab ${activeTab === "seasonality" ? "active" : ""}`}
            onClick={() => onTabChange("seasonality")}
            role="tab"
            type="button"
          >
            Sazonalidade 36a
          </button>
          <button
            aria-selected={activeTab === "may2024"}
            className={`nexo-mini-tab ${activeTab === "may2024" ? "active" : ""}`}
            onClick={() => onTabChange("may2024")}
            role="tab"
            type="button"
          >
            Cheia Mai/2024
          </button>
        </div>
        <span
          className={`nexo-badge ${liveForecast?.live_online ? "nexo-badge-real" : "nexo-badge-reanalysis"}`}
        >
          {liveForecast?.live_online ? "Ao Vivo" : "ERA5"}
        </span>
      </div>

      <p className="nexo-panel-subtitle">{subtitles[activeTab]}</p>

      {activeTab === "forecast72h" && (
        <Forecast72hSvg liveForecast={liveForecast} />
      )}
      {activeTab === "seasonality" && (
        <SeasonalitySvg seasonality={seasonality} />
      )}
      {activeTab === "may2024" && (
        <May2024Svg
          hidrosensSeries={hidrosensSeries}
          may2024Daily={may2024Daily}
        />
      )}
    </section>
  );
}

function Forecast72hSvg({
  liveForecast,
}: {
  liveForecast: LiveForecastDto | null;
}) {
  const days = liveForecast?.forecast_days ?? [];
  if (days.length === 0) {
    return (
      <p className="nexo-ai-meta">
        Previsão ao vivo indisponível no momento. Use o botão Previsão Real 72h
        para consultar novamente.
      </p>
    );
  }
  const w = 560;
  const h = 210;
  const pad = { top: 18, right: 44, bottom: 32, left: 46 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const maxRain = Math.max(20, ...days.map((d) => d.rain_mm));
  const maxWind = Math.max(30, ...days.map((d) => d.wind_max_kmh));
  const barW = Math.min(68, plotW / (days.length * 1.8));
  const xCenter = (i: number) =>
    pad.left + ((i + 0.5) / days.length) * plotW;

  return (
    <>
      <div className="nexo-svg-wrap">
        <svg
          aria-label="Gráfico de previsão 72h de chuva e vento em Pelotas"
          className="nexo-chart-svg"
          viewBox={`0 0 ${w} ${h}`}
        >
          {[0, 0.5, 1].map((f) => {
            const y = pad.top + plotH * (1 - f);
            return (
              <g key={f}>
                <line stroke="#dbe5f1" x1={pad.left} x2={w - pad.right} y1={y} y2={y} />
                <text fill="#0284c7" fontSize="10" textAnchor="end" x={pad.left - 6} y={y + 4}>
                  {(maxRain * f).toFixed(0)}mm
                </text>
                <text fill="#d97706" fontSize="10" textAnchor="start" x={w - pad.right + 6} y={y + 4}>
                  {(maxWind * f).toFixed(0)}km/h
                </text>
              </g>
            );
          })}

          {days.map((d, i) => {
            const bh = (d.rain_mm / maxRain) * plotH;
            const cx = xCenter(i);
            return (
              <g key={d.date}>
                <rect
                  fill="rgba(14, 165, 233, 0.72)"
                  height={Math.max(2, bh)}
                  rx={5}
                  width={barW}
                  x={cx - barW / 2}
                  y={pad.top + plotH - Math.max(2, bh)}
                />
                <text
                  fill="#0f172a"
                  fontSize="10.5"
                  fontWeight="700"
                  textAnchor="middle"
                  x={cx}
                  y={pad.top + plotH - Math.max(2, bh) - 5}
                >
                  {d.rain_mm.toFixed(1)} mm
                </text>
                <text fill="#4a5a70" fontSize="11" textAnchor="middle" x={cx} y={h - 10}>
                  {formatDayShort(d.date)}
                </text>
              </g>
            );
          })}

          <path
            d={days
              .map(
                (d, i) =>
                  `${i === 0 ? "M" : "L"}${xCenter(i).toFixed(1)},${(pad.top + plotH - (d.wind_max_kmh / maxWind) * plotH).toFixed(1)}`,
              )
              .join(" ")}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.5"
          />
          {days.map((d, i) => (
            <circle
              cx={xCenter(i)}
              cy={pad.top + plotH - (d.wind_max_kmh / maxWind) * plotH}
              fill="#f59e0b"
              key={`w-${d.date}`}
              r={4}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          ))}
        </svg>
      </div>
      {liveForecast && (
        <div className="nexo-chart-legend">
          <span>
            <i style={{ background: "#0ea5e9" }} /> Chuva diária (mm)
          </span>
          <span>
            <i style={{ background: "#f59e0b" }} /> Vento máx. (km/h)
          </span>
          <span>
            API₀,₈₅: <strong>{liveForecast.summary_72h.pelotas_api_085}</strong> ·
            POA 10d: <strong>{liveForecast.summary_72h.poa_upstream_rain_10d_mm} mm</strong> ·
            Nível est.:{" "}
            <strong>+{liveForecast.summary_72h.estimated_water_level_rel_m.toFixed(2)} m</strong>
          </span>
        </div>
      )}
    </>
  );
}

function SeasonalitySvg({
  seasonality,
}: {
  seasonality: EngineClimateSeasonalityDto[];
}) {
  const w = 560;
  const h = 210;
  const pad = { top: 18, right: 32, bottom: 32, left: 44 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const maxRain = Math.max(100, ...seasonality.map((m) => m.mean_rain_mm));
  const maxEv = Math.max(
    4,
    ...seasonality.map((m) => Math.max(m.events_water, m.events_dry)),
  );
  const step = plotW / Math.max(1, seasonality.length);

  return (
    <>
      <div className="nexo-svg-wrap">
        <svg
          aria-label="Sazonalidade ERA5 36 anos e eventos históricos do Atlas"
          className="nexo-chart-svg"
          viewBox={`0 0 ${w} ${h}`}
        >
          {[0, 0.5, 1].map((f) => {
            const y = pad.top + plotH * (1 - f);
            return (
              <g key={f}>
                <line stroke="#dbe5f1" x1={pad.left} x2={w - pad.right} y1={y} y2={y} />
                <text fill="#0284c7" fontSize="10" textAnchor="end" x={pad.left - 6} y={y + 4}>
                  {(maxRain * f).toFixed(0)}
                </text>
                <text fill="#dc2626" fontSize="10" textAnchor="start" x={w - pad.right + 6} y={y + 4}>
                  {Math.round(maxEv * f)}
                </text>
              </g>
            );
          })}

          {seasonality.map((m, i) => {
            const bh = (m.mean_rain_mm / maxRain) * plotH;
            const cx = pad.left + (i + 0.5) * step;
            return (
              <g key={m.label}>
                <rect
                  fill="rgba(56, 189, 248, 0.45)"
                  height={bh}
                  rx={3}
                  width={Math.max(8, step * 0.55)}
                  x={cx - Math.max(8, step * 0.55) / 2}
                  y={pad.top + plotH - bh}
                />
                <text fill="#4a5a70" fontSize="10" textAnchor="middle" x={cx} y={h - 10}>
                  {m.label}
                </text>
              </g>
            );
          })}

          {seasonality.length > 0 && (
            <>
              <path
                d={seasonality
                  .map(
                    (m, i) =>
                      `${i === 0 ? "M" : "L"}${(pad.left + (i + 0.5) * step).toFixed(1)},${(pad.top + plotH - (m.events_water / maxEv) * plotH).toFixed(1)}`,
                  )
                  .join(" ")}
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.2"
              />
              <path
                d={seasonality
                  .map(
                    (m, i) =>
                      `${i === 0 ? "M" : "L"}${(pad.left + (i + 0.5) * step).toFixed(1)},${(pad.top + plotH - (m.events_dry / maxEv) * plotH).toFixed(1)}`,
                  )
                  .join(" ")}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.2"
              />
            </>
          )}
        </svg>
      </div>
      <div className="nexo-chart-legend">
        <span>
          <i style={{ background: "#38bdf8" }} /> Chuva média ERA5 (mm)
        </span>
        <span>
          <i style={{ background: "#ef4444" }} /> Eventos Chuva/Cheia
        </span>
        <span>
          <i style={{ background: "#f59e0b" }} /> Eventos Seca
        </span>
      </div>
    </>
  );
}

function May2024Svg({
  hidrosensSeries,
  may2024Daily,
}: {
  hidrosensSeries: Record<string, EngineHidroSensPointDto[]>;
  may2024Daily: EngineMay2024DailyDto[];
}) {
  const sg = hidrosensSeries["2541390"] ?? [];
  const ljMap = new Map(
    (hidrosensSeries["2544062"] ?? []).map((p) => [p.ts, p.field1 ?? null]),
  );
  const rainMap = new Map(may2024Daily.map((d) => [d.date, d.rain_mm]));

  if (sg.length === 0) {
    return (
      <p className="nexo-ai-meta">
        Série HidroSens de maio/2024 não carregada no bundle atual.
      </p>
    );
  }

  const w = 560;
  const h = 210;
  const pad = { top: 18, right: 38, bottom: 32, left: 44 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const vals: number[] = [];
  for (const p of sg) {
    if (typeof p.field2 === "number") vals.push(p.field2);
    const l = ljMap.get(p.ts);
    if (typeof l === "number") vals.push(l);
  }
  const minV = Math.min(...vals, 0);
  const maxV = Math.max(...vals, 3);
  const spanV = Math.max(0.5, maxV - minV);
  const maxRain = Math.max(40, ...may2024Daily.map((d) => d.rain_mm));

  const xAt = (i: number) =>
    pad.left + (sg.length > 1 ? (i / (sg.length - 1)) * plotW : 0);
  const yVal = (v: number) => pad.top + plotH - ((v - minV) / spanV) * plotH;

  const buildPath = (getter: (p: EngineHidroSensPointDto) => number | null) => {
    let d = "";
    sg.forEach((p, i) => {
      const v = getter(p);
      if (v == null || Number.isNaN(v)) return;
      d += `${d === "" ? "M" : "L"}${xAt(i).toFixed(1)},${yVal(v).toFixed(1)} `;
    });
    return d;
  };

  return (
    <>
      <div className="nexo-svg-wrap">
        <svg
          aria-label="Série HidroSens bruto e chuva ERA5 de maio de 2024"
          className="nexo-chart-svg"
          viewBox={`0 0 ${w} ${h}`}
        >
          {[0, 0.5, 1].map((f) => {
            const y = pad.top + plotH * (1 - f);
            return (
              <g key={f}>
                <line stroke="#dbe5f1" x1={pad.left} x2={w - pad.right} y1={y} y2={y} />
                <text fill="#0284c7" fontSize="10" textAnchor="end" x={pad.left - 6} y={y + 4}>
                  {(minV + spanV * f).toFixed(1)}
                </text>
                <text fill="#d97706" fontSize="10" textAnchor="start" x={w - pad.right + 5} y={y + 4}>
                  {(maxRain * f).toFixed(0)}mm
                </text>
              </g>
            );
          })}

          {sg.map((p, i) => {
            if (!p.ts.endsWith("12:00")) return null;
            const rain = rainMap.get(p.ts.slice(0, 10)) ?? 0;
            if (rain <= 0) return null;
            const bh = (rain / maxRain) * plotH;
            return (
              <rect
                fill="rgba(245, 158, 11, 0.55)"
                height={bh}
                key={`r-${p.ts}`}
                width={5}
                x={xAt(i) - 2.5}
                y={pad.top + plotH - bh}
              />
            );
          })}

          <path
            d={buildPath((p) => (typeof p.field2 === "number" ? p.field2 : null))}
            fill="none"
            stroke="#0284c7"
            strokeWidth="2"
          />
          <path
            d={buildPath((p) => {
              const v = ljMap.get(p.ts);
              return typeof v === "number" ? v : null;
            })}
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
          />

          {sg
            .filter((_, i) => i % Math.max(1, Math.floor(sg.length / 6)) === 0)
            .map((p) => {
              const idx = sg.indexOf(p);
              return (
                <text
                  fill="#4a5a70"
                  fontSize="9.5"
                  key={`t-${p.ts}`}
                  textAnchor="middle"
                  x={xAt(idx)}
                  y={h - 10}
                >
                  {p.ts.slice(5, 10)}
                </text>
              );
            })}
        </svg>
      </div>
      <div className="nexo-chart-legend">
        <span>
          <i style={{ background: "#0284c7" }} /> São Gonçalo bruto
        </span>
        <span>
          <i style={{ background: "#10b981" }} /> Laranjal bruto
        </span>
        <span>
          <i style={{ background: "#f59e0b" }} /> Chuva ERA5 (mm)
        </span>
      </div>
    </>
  );
}
