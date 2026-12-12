import type { SummaryMetric } from "@/components/dashboard/summary-metrics";

export const damageEvents = [
  { id: "wind-2026-12-08", label: "Vendaval de 08/12/2026" },
] as const;

export const damageSummaryMetrics = [
  {
    label: "Imóveis danificados",
    value: "512",
    detail: "em 7 bairros",
    tone: "default",
  },
  {
    label: "Destelhamentos",
    value: "377",
    detail: "74% dos danos",
    tone: "default",
  },
  {
    label: "Famílias vulneráveis",
    value: "141",
    detail: "cruzadas com o CadÚnico",
    tone: "default",
  },
  {
    label: "Relatos com foto",
    value: "289",
    detail: "pelo WhatsApp",
    tone: "default",
  },
] as const satisfies readonly SummaryMetric[];

export const affectedAreasDemo = [
  { neighborhood: "Fragata", properties: 142, vulnerableFamilies: 58, attended: 71 },
  { neighborhood: "Areal", properties: 118, vulnerableFamilies: 33, attended: 64 },
  { neighborhood: "Laranjal", properties: 96, vulnerableFamilies: 22, attended: 55 },
  { neighborhood: "Centro", properties: 61, vulnerableFamilies: 12, attended: 80 },
  { neighborhood: "São Gonçalo", properties: 48, vulnerableFamilies: 16, attended: 40 },
] as const;
