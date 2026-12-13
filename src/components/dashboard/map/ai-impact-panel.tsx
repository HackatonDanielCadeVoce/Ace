"use client";

import type { EngineAiImpactPredictionDto } from "@/lib/engine-client";

interface AiImpactPanelProps {
  ai: EngineAiImpactPredictionDto | null | undefined;
  liveLabel: string | null;
}

function fmtInt(n: number | null | undefined): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Math.round(Number(n)).toLocaleString("pt-BR");
}

function bandBadgeClass(band: string): string {
  if (band === "critico") return "nexo-badge nexo-badge-critical";
  if (band === "alto") return "nexo-badge nexo-badge-high";
  if (band === "moderado") return "nexo-badge nexo-badge-sim";
  return "nexo-badge nexo-badge-real";
}

export function AiImpactPanel({ ai, liveLabel }: AiImpactPanelProps) {
  return (
    <section
      aria-labelledby="nexo-ai-impact-title"
      className="dashboard-card nexo-ai-impact-panel"
    >
      <div className="nexo-panel-header">
        <div>
          <h2 className="nexo-panel-title" id="nexo-ai-impact-title">
            Predição IA de Impactos Humanos (Hurdle + ExtraTrees + CQR) &amp; XAI
          </h2>
          <p className="nexo-panel-subtitle">
            {ai?.trained_on ??
              "Treinado em 2013–nov/2022 (Região 4302, Pelotas fora do treino)"}{" "}
            • Pré-processamento hidrometeorológico compacto + TWI Urbano no DEM
          </p>
        </div>
        <div className="nexo-badge-row">
          <span className="nexo-badge nexo-badge-reanalysis">
            {liveLabel ? `Previsão: ${liveLabel}` : "Cenário Simulado"}
          </span>
          <span className="nexo-badge nexo-badge-sim">
            Experimental · CQR 80%
          </span>
        </div>
      </div>

      {!ai || !ai.available ? (
        <p className="nexo-ai-meta">
          Modelo IA aguardando dados históricos locais do motor preditivo.
        </p>
      ) : (
        <div className="nexo-ai-grid">
          <article className="nexo-ai-card">
            <div className="nexo-ai-card-head">
              <span>Desabrigados (Abrigo Público)</span>
              <span className="nexo-badge nexo-badge-high">
                P(&gt;0): {Math.round((ai.desabrigados.occurrence_score || 0) * 100)}%
              </span>
            </div>
            <div className="nexo-ai-big">
              ~{fmtInt(ai.desabrigados.point_estimate)}{" "}
              <span>pessoas</span>
            </div>
            <div className="nexo-ai-band">
              Faixa Conformal CQR (p10–p90): {fmtInt(ai.desabrigados.cqr_p10)} a{" "}
              {fmtInt(ai.desabrigados.cqr_p90)}
            </div>
            <p className="nexo-ai-meta">
              <strong>Modelo:</strong> {ai.desabrigados.model} • Cobertura CQR:{" "}
              {Math.round(ai.desabrigados.benchmark_cqr_coverage * 100)}% •
              RMSLE Pelotas: {ai.desabrigados.benchmark_pelotas_rmsle}
            </p>
          </article>

          <article className="nexo-ai-card">
            <div className="nexo-ai-card-head">
              <span>Desalojados (Fora de Casa)</span>
              <span className="nexo-badge nexo-badge-real">
                {ai.desalojados.benchmark_pelotas_mae_gain_pct}% MAE Pelotas
              </span>
            </div>
            <div className="nexo-ai-big">
              ~{fmtInt(ai.desalojados.point_estimate)}{" "}
              <span>pessoas</span>
            </div>
            <div className="nexo-ai-band">
              Faixa Conformal CQR (p10–p90): {fmtInt(ai.desalojados.cqr_p10)} a{" "}
              {fmtInt(ai.desalojados.cqr_p90)}
            </div>
            <p className="nexo-ai-meta">
              <strong>Modelo:</strong> {ai.desalojados.model} • Cobertura CQR:{" "}
              {Math.round(ai.desalojados.benchmark_cqr_coverage * 100)}% •
              Mantido separado de Desabrigados
            </p>
          </article>

          <article className="nexo-ai-card">
            <div className="nexo-ai-card-head">
              <span>Índice Físico Lagunar &amp; XAI</span>
              <span className={bandBadgeClass(ai.physical_lagoon_index.band)}>
                Z={ai.physical_lagoon_index.z_score >= 0 ? "+" : ""}
                {ai.physical_lagoon_index.z_score} ({ai.physical_lagoon_index.band})
              </span>
            </div>
            <p className="nexo-ai-meta">
              Validado HidroSens Mai/24:{" "}
              <strong>
                ρ={ai.physical_lagoon_index.validated_may2024_laranjal_spearman}
              </strong>{" "}
              (Laranjal) ·{" "}
              <strong>
                ρ={ai.physical_lagoon_index.validated_may2024_saogoncalo_spearman}
              </strong>{" "}
              (S. Gonçalo)
            </p>
            <div className="nexo-xai-list">
              {(ai.xai_drivers || []).map((dr) => (
                <div className="nexo-xai-row" key={dr.driver}>
                  <div className="nexo-xai-label">
                    <span>{dr.driver}</span>
                    <strong>{dr.share_pct}%</strong>
                  </div>
                  <div className="nexo-xai-track">
                    <div
                      className="nexo-xai-fill"
                      style={{
                        width: `${Math.min(100, Math.max(4, dr.share_pct))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
