export type ResourceStatusVariant =
  | "success"
  | "attention"
  | "info"
  | "danger"
  | "neutral";

export type ResourceRow = {
  id: string;
  cells: string[];
  status: {
    label: string;
    variant: ResourceStatusVariant;
  };
};

export const deliveryTabs = [
  { id: "deliveries", label: "Entregas" },
  { id: "teams", label: "Equipes" },
  { id: "agencies", label: "Órgãos envolvidos" },
  { id: "suppliers", label: "Fornecedores" },
  { id: "stock", label: "Banco de materiais" },
] as const;

export type DeliveryTabId = (typeof deliveryTabs)[number]["id"];

export const deliveryTables: Record<
  DeliveryTabId,
  { title: string; headers: string[]; rows: ResourceRow[] }
> = {
  deliveries: {
    title: "Entregas · vendaval de 08/12",
    headers: ["Família", "Materiais", "Equipe", "Órgãos", "Fornecedor", "Situação"],
    rows: [
      {
        id: "delivery-maria",
        cells: ["Maria A. S. · Fragata", "20 telhas · 1 lona", "Equipe 2", "Defesa Civil, Obras", "Fornecedor A"],
        status: { label: "Em rota", variant: "attention" },
      },
      {
        id: "delivery-carlos",
        cells: ["Carlos M. · Areal", "32 telhas · 2 lonas", "Equipe 4", "Defesa Civil", "Estoque próprio"],
        status: { label: "Entregue", variant: "success" },
      },
      {
        id: "delivery-rosa",
        cells: ["Rosa P. · Laranjal", "2 colchões · 1 cesta básica", "Equipe 1", "Assistência Social", "Estoque próprio"],
        status: { label: "Agendada 16h", variant: "info" },
      },
      {
        id: "delivery-ana",
        cells: ["Ana C. R. · Fragata", "24 telhas · 1 lona", "A definir", "Defesa Civil, Obras", "Fornecedor B"],
        status: { label: "Falta material", variant: "danger" },
      },
    ],
  },
  teams: {
    title: "Equipes · vendaval de 08/12",
    headers: ["Equipe", "Órgão responsável", "Atuação", "Entregas", "Situação"],
    rows: [
      {
        id: "team-1",
        cells: ["Equipe 1", "Defesa Civil", "Laranjal · entrega agendada", "1"],
        status: { label: "Agendada 16h", variant: "info" },
      },
      {
        id: "team-2",
        cells: ["Equipe 2", "Defesa Civil", "Fragata · telhas e lona", "1"],
        status: { label: "Em rota", variant: "attention" },
      },
      {
        id: "team-4",
        cells: ["Equipe 4", "Defesa Civil", "Areal · telhas e lonas", "1"],
        status: { label: "Entregue", variant: "success" },
      },
      {
        id: "team-unassigned",
        cells: ["A definir", "Defesa Civil, Obras", "Fragata · falta material", "0"],
        status: { label: "Pendente", variant: "danger" },
      },
    ],
  },
  agencies: {
    title: "Órgãos envolvidos · vendaval de 08/12",
    headers: ["Órgão", "Atuação", "Equipes / demandas", "Situação"],
    rows: [
      {
        id: "agency-civil-defense",
        cells: ["Defesa Civil", "Coordenação, vistoria e entrega", "4 equipes em campo"],
        status: { label: "Em campo", variant: "info" },
      },
      {
        id: "agency-public-works",
        cells: ["Secretaria de Obras", "Reparo de telhados", "2 equipes"],
        status: { label: "Acionada", variant: "success" },
      },
      {
        id: "agency-social",
        cells: ["Assistência Social", "Famílias do CadÚnico", "Famílias encaminhadas"],
        status: { label: "Acionada", variant: "success" },
      },
      {
        id: "agency-sanep",
        cells: ["SANEP", "Água e esgoto", "Sem solicitações pendentes"],
        status: { label: "Sem pendências", variant: "neutral" },
      },
    ],
  },
  suppliers: {
    title: "Fornecedores · vendaval de 08/12",
    headers: ["Fornecedor", "Materiais", "Entrega prevista", "Situação"],
    rows: [
      {
        id: "supplier-a",
        cells: ["Fornecedor A", "800 telhas", "13/12"],
        status: { label: "Confirmado", variant: "success" },
      },
      {
        id: "supplier-b",
        cells: ["Fornecedor B", "600 telhas e 40 kits", "15/12"],
        status: { label: "Aguarda empenho", variant: "attention" },
      },
    ],
  },
  stock: {
    title: "Banco de materiais · vendaval de 08/12",
    headers: ["Material", "Em estoque", "Pedidos", "Situação"],
    rows: [
      {
        id: "stock-roof-tiles",
        cells: ["Telhas de fibrocimento", "1.260", "1.990"],
        status: { label: "Faltam 730", variant: "danger" },
      },
      {
        id: "stock-tarps",
        cells: ["Lonas", "380", "90"],
        status: { label: "Suficiente", variant: "success" },
      },
      {
        id: "stock-mattresses",
        cells: ["Colchões", "96", "40"],
        status: { label: "Suficiente", variant: "success" },
      },
      {
        id: "stock-food-baskets",
        cells: ["Cestas básicas", "210", "120"],
        status: { label: "Suficiente", variant: "success" },
      },
      {
        id: "stock-hygiene-kits",
        cells: ["Kits de higiene", "54", "75"],
        status: { label: "Faltam 21", variant: "danger" },
      },
    ],
  },
};

export const materialStockDemo = [
  { id: "roof-tiles", label: "Telhas de fibrocimento", stock: 1260, ordered: 1990 },
  { id: "tarps", label: "Lonas", stock: 380, ordered: 90 },
  { id: "mattresses", label: "Colchões", stock: 96, ordered: 40 },
  { id: "food-baskets", label: "Cestas básicas", stock: 210, ordered: 120 },
  { id: "hygiene-kits", label: "Kits de higiene", stock: 54, ordered: 75 },
] as const;

export const involvedAgenciesDemo = [
  {
    id: "civil-defense",
    name: "Defesa Civil",
    details: "Coordenação, vistoria e entrega",
    status: "4 equipes em campo",
    variant: "info",
  },
  {
    id: "public-works",
    name: "Secretaria de Obras",
    details: "Reparo de telhados",
    status: "2 equipes",
    variant: "info",
  },
  {
    id: "social-assistance",
    name: "Assistência Social",
    details: "Famílias do CadÚnico",
    status: "Acionada",
    variant: "success",
  },
  {
    id: "sanep",
    name: "SANEP",
    details: "Água e esgoto",
    status: "Sem pendências",
    variant: "neutral",
  },
] as const;

export const suppliersDemo = [
  {
    id: "supplier-a",
    name: "Fornecedor A",
    details: "800 telhas · entrega em 13/12",
    status: "Confirmado",
    variant: "success",
  },
  {
    id: "supplier-b",
    name: "Fornecedor B",
    details: "600 telhas e 40 kits · 15/12",
    status: "Aguarda empenho",
    variant: "attention",
  },
] as const;
