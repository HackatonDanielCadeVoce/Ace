export const alertSeverities = [
  {
    id: "informativo",
    label: "Informativo",
    messageLabel: "INFORMATIVO",
    icon: "alert-info",
  },
  {
    id: "atencao",
    label: "Atenção",
    messageLabel: "ATENÇÃO",
    icon: "alert-attention",
  },
  {
    id: "severo",
    label: "Severo",
    messageLabel: "SEVERO",
    icon: "alert-severe",
  },
  {
    id: "extremo",
    label: "Extremo",
    messageLabel: "EXTREMO",
    icon: "alert-extreme",
  },
] as const;

export type AlertSeverity = (typeof alertSeverities)[number]["id"];

export const alertEventTypes = [
  "Vendaval e granizo",
  "Enchente",
  "Ciclone",
  "Tempestade",
] as const;

export const alertAreas = [
  "Toda a cidade",
  "Areal",
  "Centro",
  "Colônia Z3",
  "Fragata",
  "Laranjal",
  "São Gonçalo",
  "Três Vendas",
] as const;

export const alertDraftDefaults = {
  severity: "severo" as AlertSeverity,
  eventType: "Vendaval e granizo",
  title: "Ventos fortes e granizo",
  areas: ["Toda a cidade"],
  instructions: [
    "Guarde ou amarre objetos soltos do quintal.",
    "Fique longe de árvores, postes e fios.",
    "Se o telhado for danificado, relate pelo WhatsApp da Defesa Civil.",
  ].join("\n"),
  validUntil: "2026-12-12T22:00",
  channels: {
    whatsapp: true,
    website: true,
  },
} as const;
