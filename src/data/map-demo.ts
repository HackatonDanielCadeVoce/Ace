import type { DashboardIconName } from "@/components/dashboard/icon";

export const mapLayers = [
  {
    id: "shelters",
    label: "Abrigos",
    icon: "house",
    legend: [{ label: "Abrigo aberto (4 de 7)", marker: "shelter" }],
    features: [
      { title: "Abrigo Fragata", details: "Em operação · capacidade ilustrativa" },
      { title: "Abrigo Centro", details: "Em operação · capacidade ilustrativa" },
      { title: "Abrigo Laranjal", details: "Em operação · capacidade ilustrativa" },
      { title: "Abrigo Colônia Z3", details: "Em operação · capacidade ilustrativa" },
    ],
  },
  {
    id: "flood",
    label: "Risco de alagamento",
    icon: "cloud-rain",
    legend: [
      { label: "Risco alto", marker: "risk-high" },
      { label: "Risco médio", marker: "risk-medium" },
    ],
    features: [
      { title: "Laranjal", details: "Risco de alagamento alto" },
      { title: "Colônia Z3", details: "Risco de alagamento alto" },
      { title: "São Gonçalo", details: "Risco de alagamento médio" },
      { title: "Areal", details: "Risco de alagamento médio" },
    ],
  },
  {
    id: "wind",
    label: "Ventos fortes",
    icon: "wind",
    legend: [
      {
        label: "Rajadas de 70 a 90 km/h, das 16h às 22h",
        marker: "wind-band",
      },
    ],
    features: [
      { title: "Faixa de rajadas", details: "70 a 90 km/h · das 16h às 22h" },
      { title: "Direção ilustrada", details: "Rajadas indicadas de noroeste a sudeste" },
    ],
  },
  {
    id: "reports",
    label: "Relatos do WhatsApp",
    icon: "message",
    legend: [{ label: "Relatos recebidos hoje (46)", marker: "report" }],
    features: [
      { title: "Areal", details: "4 relatos demonstrativos" },
      { title: "Fragata", details: "3 relatos demonstrativos" },
      { title: "Laranjal", details: "2 relatos demonstrativos" },
      { title: "Centro", details: "2 relatos demonstrativos" },
      { title: "Colônia Z3", details: "1 relato demonstrativo" },
    ],
  },
  {
    id: "damage",
    label: "Danos do vendaval",
    icon: "layers",
    legend: [
      {
        label: "Imóveis danificados por região; os números são ilustrativos",
        marker: "damage",
      },
    ],
    features: [
      { title: "Fragata", details: "142 imóveis · demonstração" },
      { title: "Areal", details: "118 imóveis · demonstração" },
      { title: "Laranjal", details: "96 imóveis · demonstração" },
      { title: "Centro", details: "61 imóveis · demonstração" },
      { title: "São Gonçalo", details: "48 imóveis · demonstração" },
      { title: "Três Vendas", details: "29 imóveis · demonstração" },
      { title: "Colônia Z3", details: "18 imóveis · demonstração" },
    ],
  },
] as const satisfies readonly {
  id: string;
  label: string;
  icon: DashboardIconName;
  legend: readonly { label: string; marker: string }[];
  features: readonly { title: string; details: string }[];
}[];

export type MapLayerId = (typeof mapLayers)[number]["id"];
export type MapLayer = (typeof mapLayers)[number];

export const forecastDemo = [
  { period: "Hoje, 16h às 22h", rain: "18 mm", wind: "até 90 km/h", hail: "Provável" },
  { period: "Domingo", rain: "35 mm", wind: "até 40 km/h", hail: "Não" },
  { period: "Segunda", rain: "2 mm", wind: "até 20 km/h", hail: "Não" },
] as const;

export const regionalPredictionsDemo = [
  {
    region: "Laranjal",
    status: "Destelhamento: alto",
    tone: "warning",
    description:
      "Rajadas mais fortes junto à lagoa e 96 casas danificadas no vendaval de 08/12.",
  },
  {
    region: "Fragata",
    status: "Destelhamento: alto",
    tone: "warning",
    description:
      "Maior número de destelhamentos no último evento e 58 famílias vulneráveis.",
  },
  {
    region: "Colônia Z3",
    status: "Alagamento: médio",
    tone: "attention",
    description: "Nível da lagoa em alta com o vento sul.",
  },
  {
    region: "Centro",
    status: "Queda de árvores: médio",
    tone: "attention",
    description: "11 protocolos de árvore com risco de queda abertos.",
  },
] as const;
