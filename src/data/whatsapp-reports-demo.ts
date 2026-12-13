export type WhatsAppReportPhoto = {
  label: string;
  url?: string;
};

export type WhatsAppReport = {
  id: string;
  occurrenceId?: string;
  description?: string;
  protocolNumber?: string | null;
  familyOccurrenceId?: string | null;
  receivedAt: string;
  person: string;
  neighborhood: string;
  loss: string;
  vulnerabilities: string[];
  status: "Sem triagem" | "Na entrega" | "Triado";
  category: "natural" | "individual";
  event: string;
  priority: "alta" | "normal";
  cpf: string;
  phone: string;
  address: string;
  familySize: number;
  vulnerabilityDetails: string;
  cadUnico: string;
  photos: string[];
  photoItems?: WhatsAppReportPhoto[];
};

export const reportFilters = [
  { id: "all", label: "Todos", count: 46 },
  { id: "natural", label: "Desastre natural", count: 31 },
  { id: "individual", label: "Desastre individual", count: 15 },
  { id: "untriaged", label: "Sem triagem", count: 12 },
  { id: "vulnerable", label: "Família vulnerável", count: 19 },
] as const;

export type ReportFilter = (typeof reportFilters)[number]["id"];

export const whatsappReportsDemo: WhatsAppReport[] = [
  {
    id: "W-1287",
    receivedAt: "14h21",
    person: "Maria A. S.",
    neighborhood: "Fragata",
    loss: "Destelhamento",
    vulnerabilities: ["Idoso", "PcD"],
    status: "Sem triagem",
    category: "natural",
    event: "Vendaval",
    priority: "alta",
    cpf: "***.456.789-**",
    phone: "(53) 9****-4410",
    address: "Rua Ign., 450 · Fragata",
    familySize: 4,
    vulnerabilityDetails: "Idoso de 78 anos · pessoa com deficiência",
    cadUnico: "Cadastro atualizado em 03/2026 · recebe Bolsa Família",
    photos: ["Telhado", "Quarto", "Quintal"],
    photoItems: [
      { label: "Telhado", url: "/mock-relatos/wa-001-telhado.jpg" },
      { label: "Quarto", url: "/mock-relatos/wa-001-quarto.jpg" },
      { label: "Quintal", url: "/mock-relatos/wa-004-enchente.jpg" },
    ],
  },
  {
    id: "W-1286",
    receivedAt: "14h18",
    person: "Carlos M.",
    neighborhood: "Areal",
    loss: "Destelhamento",
    vulnerabilities: ["Criança"],
    status: "Na entrega",
    category: "natural",
    event: "Vendaval",
    priority: "normal",
    cpf: "***.128.654-**",
    phone: "(53) 9****-1286",
    address: "Rua das Acácias, 120 · Areal",
    familySize: 5,
    vulnerabilityDetails: "Duas crianças na família",
    cadUnico: "Cadastro localizado",
    photos: ["Telhado", "Sala"],
    photoItems: [
      { label: "Telhado", url: "/mock-relatos/wa-001-telhado.jpg" },
      { label: "Sala", url: "/mock-relatos/wa-002-sala.jpg" },
    ],
  },
  {
    id: "W-1285",
    receivedAt: "14h09",
    person: "Rosa P.",
    neighborhood: "Laranjal",
    loss: "Água entrou na casa",
    vulnerabilities: ["Idoso"],
    status: "Sem triagem",
    category: "natural",
    event: "Alagamento",
    priority: "normal",
    cpf: "***.307.155-**",
    phone: "(53) 9****-1285",
    address: "Av. Rio Grande, 80 · Laranjal",
    familySize: 3,
    vulnerabilityDetails: "Pessoa idosa na família",
    cadUnico: "Aguardando consulta",
    photos: ["Interior da casa"],
    photoItems: [{ label: "Interior da casa", url: "/mock-relatos/wa-003-interior.jpg" }],
  },
  {
    id: "W-1284",
    receivedAt: "13h57",
    person: "Jorge L.",
    neighborhood: "São Gonçalo",
    loss: "Perda de móveis",
    vulnerabilities: [],
    status: "Triado",
    category: "natural",
    event: "Vendaval",
    priority: "normal",
    cpf: "***.210.874-**",
    phone: "(53) 9****-1284",
    address: "Rua do Canal, 72 · São Gonçalo",
    familySize: 2,
    vulnerabilityDetails: "Nenhuma informada",
    cadUnico: "Não localizado",
    photos: ["Móveis danificados"],
    photoItems: [{ label: "Móveis danificados", url: "/mock-relatos/wa-004-enchente.jpg" }],
  },
  {
    id: "W-1283",
    receivedAt: "13h40",
    person: "Ana C. R.",
    neighborhood: "Fragata",
    loss: "Destelhamento",
    vulnerabilities: ["Gestante"],
    status: "Na entrega",
    category: "natural",
    event: "Vendaval",
    priority: "normal",
    cpf: "***.793.042-**",
    phone: "(53) 9****-1283",
    address: "Rua General Neto, 206 · Fragata",
    familySize: 3,
    vulnerabilityDetails: "Gestante",
    cadUnico: "Cadastro localizado",
    photos: ["Telhado"],
    photoItems: [{ label: "Telhado", url: "/mock-relatos/wa-005-cumeeira.jpg" }],
  },
  {
    id: "W-1282",
    receivedAt: "13h24",
    person: "Paulo R.",
    neighborhood: "Três Vendas",
    loss: "Incêndio em residência",
    vulnerabilities: [],
    status: "Sem triagem",
    category: "individual",
    event: "Incêndio residencial",
    priority: "alta",
    cpf: "***.682.320-**",
    phone: "(53) 9****-1282",
    address: "Rua São Jorge, 51 · Três Vendas",
    familySize: 2,
    vulnerabilityDetails: "Nenhuma informada",
    cadUnico: "Aguardando consulta",
    photos: ["Fachada"],
    photoItems: [{ label: "Fachada", url: "/mock-relatos/wa-006-incendio.jpg" }],
  },
  {
    id: "W-1281",
    receivedAt: "13h02",
    person: "Luiza F.",
    neighborhood: "Centro",
    loss: "Árvore caída no muro",
    vulnerabilities: [],
    status: "Triado",
    category: "individual",
    event: "Queda de árvore",
    priority: "normal",
    cpf: "***.024.981-**",
    phone: "(53) 9****-1281",
    address: "Rua Andrade Neves, 340 · Centro",
    familySize: 1,
    vulnerabilityDetails: "Nenhuma informada",
    cadUnico: "Não consultado",
    photos: ["Muro"],
    photoItems: [{ label: "Muro", url: "/mock-relatos/wa-007-arvore.jpg" }],
  },
];
