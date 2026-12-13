export interface SummaryMetric {
  label: string;
  value: string | number;
  detail: string;
  tone: "danger" | "default";
}

interface SummaryMetricsProps {
  metrics: readonly SummaryMetric[];
  ariaLabel?: string;
}

export function SummaryMetrics({
  metrics,
  ariaLabel = "Indicadores operacionais",
}: SummaryMetricsProps) {
  return (
    <section aria-label={ariaLabel} className="dashboard-metrics">
      {metrics.map((metric) => (
        <article className="dashboard-metric" key={metric.label}>
          <h2>{metric.label}</h2>
          <p className="dashboard-metric-value">{metric.value}</p>
          <p className={`dashboard-metric-detail dashboard-tone-${metric.tone}`}>
            {metric.detail}
          </p>
        </article>
      ))}
    </section>
  );
}
