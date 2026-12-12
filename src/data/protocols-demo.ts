export const protocolFilters = [
  { id: "all", label: "Todos", count: 38 },
  { id: "collapse", label: "Risco de desabamento", count: 9 },
  { id: "housing", label: "Moradia irregular e laudos", count: 12 },
  { id: "tree", label: "Árvore com risco de queda", count: 11 },
  { id: "fire", label: "Incêndio", count: 3 },
  { id: "other", label: "Outros", count: 3 },
] as const;

export type ProtocolFilter = (typeof protocolFilters)[number]["id"];
export type ProtocolCategory = Exclude<ProtocolFilter, "all">;
export type ProtocolSort = "deadline" | "recent" | "neighborhood";

export interface DemoProtocol {
  agencies: string;
  category: ProtocolCategory;
  deadline: string | null;
  deadlineLabel: string;
  deadlineUrgent?: boolean;
  id: string;
  icon: "file" | "tree" | "house" | "fire";
  neighborhood: string;
  origin: string;
  receivedAt: string;
  status: string;
  statusVariant: "success" | "warning" | "info" | "attention";
  subtitle?: string;
  type: string;
}

export const demoProtocols: DemoProtocol[] = [
  {
    id: "PRT-2026-0412",
    category: "housing",
    icon: "file",
    type: "Pedido de laudo",
    subtitle: "Moradia em área de risco",
    neighborhood: "Areal",
    origin: "App",
    agencies: "Defesa Civil, Habitação",
    status: "Vistoria agendada",
    statusVariant: "info",
    deadline: "2026-12-15",
    deadlineLabel: "15/12",
    receivedAt: "2026-12-12T14:30:00",
  },
  {
    id: "PRT-2026-0410",
    category: "tree",
    icon: "tree",
    type: "Árvore com risco de queda",
    neighborhood: "Centro",
    origin: "WhatsApp",
    agencies: "Qualidade Ambiental",
    status: "Aguarda órgão",
    statusVariant: "attention",
    deadline: "2026-12-13",
    deadlineLabel: "13/12",
    deadlineUrgent: true,
    receivedAt: "2026-12-12T14:18:00",
  },
  {
    id: "PRT-2026-0409",
    category: "collapse",
    icon: "house",
    type: "Risco de desabamento",
    neighborhood: "Fragata",
    origin: "WhatsApp",
    agencies: "Defesa Civil, Obras",
    status: "Vistoria hoje",
    statusVariant: "warning",
    deadline: "2026-12-12",
    deadlineLabel: "12/12",
    receivedAt: "2026-12-12T14:09:00",
  },
  {
    id: "PRT-2026-0405",
    category: "fire",
    icon: "fire",
    type: "Incêndio em residência",
    neighborhood: "Três Vendas",
    origin: "Telefone 199",
    agencies: "Bombeiros, Assistência Social",
    status: "Em andamento",
    statusVariant: "info",
    deadline: "2026-12-18",
    deadlineLabel: "18/12",
    receivedAt: "2026-12-12T13:42:00",
  },
  {
    id: "PRT-2026-0398",
    category: "other",
    icon: "house",
    type: "Ocupação irregular",
    neighborhood: "São Gonçalo",
    origin: "Portal",
    agencies: "Defesa Civil, Habitação",
    status: "Laudo emitido",
    statusVariant: "success",
    deadline: null,
    deadlineLabel: "n/a",
    receivedAt: "2026-12-11T16:20:00",
  },
];
