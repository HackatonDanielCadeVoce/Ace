export interface RegistryField {
  key: string;
  label: string;
  type?: "text" | "textarea" | "datetime-local" | "number" | "checkbox" | "select" | "types";
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
}
export interface RegistryDefinition {
  label: string;
  description: string;
  fields: RegistryField[];
  location?: boolean;
  scoped?: boolean;
}
const name: RegistryField = { key: "nome", label: "Nome", required: true };
const description: RegistryField = { key: "descricao", label: "Descrição", type: "textarea" };
const active: RegistryField = { key: "ativo", label: "Cadastro ativo", type: "checkbox" };
const contact: RegistryField = { key: "contato", label: "Contato institucional" };
export const locationFields: RegistryField[] = [
  { key: "logradouro", label: "Logradouro", required: true },
  { key: "numero", label: "Número" }, { key: "bairro", label: "Bairro" },
  { key: "municipio", label: "Município", required: true },
  { key: "uf", label: "UF", required: true },
  { key: "latitude", label: "Latitude", type: "number", min: -90, max: 90 },
  { key: "longitude", label: "Longitude", type: "number", min: -180, max: 180 },
];
export const registries = {
  eventos: { label: "Eventos de desastre", description: "Eventos monitorados, ativos e encerrados, disponíveis para alertas e mapeamento de danos.", fields: [name, description,
    { key: "inicio", label: "Início", type: "datetime-local", required: true },
    { key: "fim", label: "Fim", type: "datetime-local" },
    { key: "situacao", label: "Situação", type: "select", options: ["monitoramento", "ativo", "encerrado"], required: true },
    { key: "tipos", label: "Tipos de desastre associados", type: "types", required: true }] },
  fontes: { label: "Fontes de dados", description: "Instituições e referências utilizadas em alertas, previsões e informações geográficas. Cadastrar uma fonte não configura uma integração automática.", fields: [name,
    { key: "organizacao", label: "Organização responsável" }, { key: "referencia", label: "Referência ou endereço da fonte" }, description, active] },
  depositos: { label: "Depósitos", description: "Locais de armazenamento do seu órgão, disponíveis para entradas, transferências e entregas de materiais.", fields: [name, active], location: true, scoped: true },
  materiais: { label: "Materiais", description: "Catálogo de materiais disponíveis para estoque e entregas.", fields: [{ key: "codigo", label: "Código", required: true }, name, description, { key: "unidade", label: "Unidade", required: true }, { key: "fracionavel", label: "Permite quantidade fracionada", type: "checkbox" }, active] },
  fornecedores: { label: "Fornecedores", description: "Fornecedores de materiais, disponíveis nos registros de entrada de estoque.", fields: [name,
    { key: "documento", label: "Documento do fornecedor" }, contact, active] },
  orgaos: { label: "Órgãos", description: "Secretarias e instituições envolvidas no atendimento e na coordenação dos recursos.", fields: [name,
    { key: "sigla", label: "Sigla" }, { key: "tipo", label: "Tipo de órgão", required: true }, contact, active] },
  abrigos: { label: "Abrigos", description: "Cadastro físico dos abrigos do seu órgão. A abertura de operações e o acolhimento de famílias exigem um fluxo próprio; este cadastro não publica ocupação no mapa.", fields: [name,
    { key: "capacidade_cadastrada", label: "Capacidade cadastrada (pessoas)", type: "number", required: true, min: 0, max: 1000000 },
    { key: "contato_publico", label: "Contato público" }, active], location: true, scoped: true },
  tipos: { label: "Tipos de ocorrência", description: "Catálogo de desastres e ocorrências usado na classificação dos eventos e atendimentos.", fields: [
    { key: "codigo", label: "Código", required: true }, name, description, active] },
} satisfies Record<string, RegistryDefinition>;
export type RegistryKind = keyof typeof registries;
export function isRegistryKind(value: string): value is RegistryKind {
  return Object.hasOwn(registries, value);
}
export function registryDefinition(kind: RegistryKind): RegistryDefinition { return registries[kind]; }
