export const demoProtocolDetail = {
  id: "PRT-2026-0412",
  title: "Pedido de laudo",
  summary: "Moradia em área de risco",
  deadline: "15/12",
  requester: [
    { label: "Solicitante", value: "Joana da S. P." },
    { label: "CPF", value: "***.456.789-**" },
    { label: "Contato", value: "(53) 9****-4567" },
    { label: "Endereço", value: "Rua [nome], 120 · Areal" },
    {
      label: "Situação declarada",
      value: "Risco de desabamento ou deslizamento",
    },
    { label: "Finalidade", value: "Programa habitacional" },
    { label: "Pessoas na moradia", value: "5" },
    { label: "CadÚnico", value: "Inscrita · cadastro de 01/2026" },
    { label: "Origem", value: "App Minuano · 12/12, 14h40" },
  ],
  photos: ["Fachada", "Rachadura"],
  timeline: [
    {
      title: "Pedido recebido pelo app",
      detail: "12/12, 14h40",
      state: "completed",
    },
    {
      title: "Triagem e consulta ao CadÚnico",
      detail: "12/12, 15h10 · Ana Ribeiro",
      state: "completed",
    },
    {
      title: "Vistoria agendada",
      detail: "15/12, 9h · Equipe 2 · avisado pelo WhatsApp",
      state: "current",
    },
    {
      title: "Emissão do laudo",
      detail: "Depois da vistoria",
      state: "upcoming",
    },
    {
      title: "Encaminhado à Habitação",
      detail: "Automático após o laudo",
      state: "upcoming",
    },
  ],
  agencies: [
    {
      name: "Defesa Civil",
      responsibility: "Vistoria e emissão do laudo",
      status: "Responsável",
      variant: "info",
    },
    {
      name: "Secretaria de Habitação",
      responsibility: "Programa habitacional",
      status: "Aguarda laudo",
      variant: "attention",
    },
    {
      name: "Assistência Social",
      responsibility: "Confirmação no CadÚnico",
      status: "Concluído",
      variant: "success",
    },
  ],
} as const;
