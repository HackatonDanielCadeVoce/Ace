/**
 * Tipos do app. Os nomes seguem o banco da equipe (database/ e docs/modelagem/):
 * AlertaPublico, Abrigo/OperacaoAbrigo, AreaGeografica, Protocolo e SolicitacaoLaudo.
 */

/** Níveis do design.md. No banco: informativo, atencao, alerta (= severo), emergencia (= extremo). */
export type NivelAlerta = 'informativo' | 'atencao' | 'severo' | 'extremo';

export interface Alerta {
  id: string;
  nivel: NivelAlerta;
  fonte: string;
  titulo: string;
  /** Linha curta do cartão da tela inicial. */
  resumo: string;
  /** Quando, em destaque ("Hoje, das 16h às 22h"). */
  quando: string;
  /** Onde, completando a frase do "quando". */
  onde: string;
  /** Consequência possível, em tom calmo. */
  impacto: string;
  /** No máximo 3 ações, no imperativo. */
  acoes: string[];
  emitidoEm: string;
  atualizadoEm: string;
  validoAte: string;
  proximaAtualizacao: string;
  /** Mesmo texto do SMS oficial (40199). */
  textoOficial: string;
}

export interface ItemPrevisao {
  rotulo: string;
  valor: string;
}

export type CondicaoClima =
  | 'limpo'
  | 'parcialmente_nublado'
  | 'nublado'
  | 'neblina'
  | 'garoa'
  | 'chuva_fraca'
  | 'chuva'
  | 'chuva_forte'
  | 'tempestade'
  | 'granizo'
  | 'neve';

export type UnidadeTemp = 'C' | 'F';
export type UnidadeVento = 'kmh' | 'ms' | 'mph';

export interface UnidadesClima {
  temp: UnidadeTemp;
  vento: UnidadeVento;
}

export interface LocalClima {
  nome: string;
  cep?: string;
  lat: number;
  lng: number;
  origem: 'padrao' | 'manual' | 'cep' | 'gps';
}

export interface ClimaAtual {
  temperaturaC: number;
  sensacaoC: number;
  umidadePct: number;
  ventoKmh: number;
  rajadaKmh: number;
  direcaoVentoGraus?: number;
  chuvaMm: number;
  codigoWmo: number;
  condicao: CondicaoClima;
  descricao: string;
  ehDia: boolean;
}

export interface HoraVento {
  em: string;
  ventoKmh: number;
  rajadaKmh: number;
  direcaoGraus: number;
}

export interface DiaPrevisao {
  data: string;
  rotulo: string;
  condicao: CondicaoClima;
  descricao: string;
  tempMinC: number;
  tempMaxC: number;
  chuvaMm: number;
  probChuvaPct: number;
  ventoMaxKmh: number;
  rajadaMaxKmh: number;
}

export interface Previsao {
  atualizadoEm: string;
  itens: ItemPrevisao[];
  local?: LocalClima;
  fonte?: 'open-meteo' | 'exemplo';
  atual?: ClimaAtual;
  dias?: DiaPrevisao[];
  proximasHorasVento?: HoraVento[];
}

export interface Abrigo {
  id: string;
  nome: string;
  /** Nome curto para a foto e para leitores de tela. */
  nomeCurto: string;
  endereco: string;
  bairro: string;
  lat: number;
  lng: number;
  /** capacidade_operacional da OperacaoAbrigo aberta. */
  capacidade: number;
  ocupadas: number;
  ocupacaoAtualizadaEm: string;
  aberto: boolean;
  aceitaAnimais: boolean;
  recursos: string;
  /** Caminho da foto, quando houver (ver HANDOFF: foto real pendente). */
  foto?: string;
}

export type Risco = 'alto' | 'medio';

export interface AreaAlagamento {
  id: string;
  nome: string;
  risco: Risco;
  /** Polígono [lat, lng][] aproximado, só para demonstração. */
  contorno: [number, number][];
}

export interface FaixaVento {
  titulo: string;
  descricao: string;
  /** Texto curto escrito sobre o mapa e onde colocá-lo (trecho da faixa com poucos nomes). */
  rotulo: string;
  posicaoRotulo: [number, number];
  contorno: [number, number][];
}

export interface DadosMapa {
  atualizadoEm: string;
  origem?: 'api' | 'exemplo';
  alagamento: AreaAlagamento[];
  ventos: FaixaVento;
}

export type SituacaoMoradia = 'desabamento' | 'alagamento' | 'irregular' | 'outra';

export interface Endereco {
  cep: string;
  logradouro: string;
  bairro: string;
  lat?: number;
  lng?: number;
  precisaoMetros?: number;
}

export interface Responsavel {
  nome: string;
  cpf: string;
  telefone: string;
}

/** Rascunho do pedido de laudo, salvo a cada alteração. */
export interface RascunhoLaudo {
  substituiPedidoId?: string;
  situacao?: SituacaoMoradia;
  endereco: Endereco;
  responsavel: Responsavel;
  fotos: string[];
  declaracao: boolean;
}

/** Estado de envio no aparelho (fila offline). */
export type EstadoEnvio = 'pendente' | 'enviando' | 'enviado' | 'rejeitado';

/** Etapas mostradas na linha do tempo (SolicitacaoLaudo + Vistoria + DocumentoEmitido). */
export type EtapaPedido = 'recebido' | 'em_analise' | 'vistoria' | 'laudo_emitido' | 'concluido';

export interface Pedido {
  id: string;
  protocolo: string;
  titulo: string;
  situacao: SituacaoMoradia | 'arvore';
  endereco: Endereco;
  responsavel: Responsavel;
  fotos: string[];
  criadoEm: string;
  enviadoEm?: string;
  estado: EstadoEnvio;
  erroEnvio?: string;
  etapa: EtapaPedido;
  etapaDesde?: string;
  /** Pedido de exemplo, só para a demonstração. */
  exemplo?: boolean;
}

export interface Usuario {
  nome: string;
  primeiroNome: string;
  cpf: string;
  telefone: string;
  origem: 'govbr-simulado';
  entrouEm: string;
}

export interface Consentimento {
  cadUnico: boolean;
  registradoEm: string;
}
