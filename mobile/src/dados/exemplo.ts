/**
 * Dados de exemplo, coerentes com as telas do canvas (design/telas).
 * Nomes, números e coordenadas são fictícios ou aproximados e precisam ser validados
 * com a Defesa Civil de Pelotas antes de qualquer uso real.
 */
import type { Abrigo, Alerta, DadosMapa, Pedido, Previsao } from '../tipos';

export const ALERTA_EXEMPLO: Alerta = {
  id: 'alerta-2026-12-12-ventos',
  nivel: 'severo',
  fonte: 'Defesa Civil de Pelotas',
  titulo: 'Ventos fortes e granizo',
  resumo: 'Hoje, das 16h às 22h, em toda a cidade',
  quando: 'Hoje, das 16h às 22h',
  onde: 'em toda a cidade. Mais forte na zona sul, no Laranjal e na Colônia Z3.',
  impacto: 'Rajadas de até 90 km/h podem derrubar árvores e danificar telhados.',
  acoes: [
    'Fique em local fechado, longe de janelas.',
    'Guarde ou amarre objetos soltos do quintal.',
    'Não fique embaixo de árvores nem perto de fios.',
  ],
  emitidoEm: '2026-12-12T14:32:00-03:00',
  atualizadoEm: '2026-12-12T14:32:00-03:00',
  validoAte: '2026-12-12T22:00:00-03:00',
  proximaAtualizacao: '18h',
  textoOficial:
    'DEFESA CIVIL PELOTAS: ALERTA SEVERO. Ventos de ate 90 km/h e granizo hoje ate 22h. Recolha objetos soltos e fique longe de arvores. Emergencia 199',
};

export const PREVISAO_EXEMPLO: Previsao = {
  atualizadoEm: '2026-12-12T14:32:00-03:00',
  fonte: 'exemplo',
  local: {
    nome: 'Pelotas, RS',
    lat: -31.7654,
    lng: -52.3376,
    origem: 'padrao',
  },
  atual: {
    temperaturaC: 23.4,
    sensacaoC: 24.1,
    umidadePct: 76,
    ventoKmh: 38,
    rajadaKmh: 90,
    direcaoVentoGraus: 225,
    chuvaMm: 12.4,
    codigoWmo: 95,
    condicao: 'tempestade',
    descricao: 'Tempestade com raios',
    ehDia: true,
  },
  proximasHorasVento: [
    { em: '2026-12-12T15:00:00-03:00', ventoKmh: 40, rajadaKmh: 62, direcaoGraus: 220 },
    { em: '2026-12-12T17:00:00-03:00', ventoKmh: 48, rajadaKmh: 82, direcaoGraus: 215 },
    { em: '2026-12-12T19:00:00-03:00', ventoKmh: 52, rajadaKmh: 90, direcaoGraus: 205 },
    { em: '2026-12-12T21:00:00-03:00', ventoKmh: 44, rajadaKmh: 76, direcaoGraus: 195 },
    { em: '2026-12-12T23:00:00-03:00', ventoKmh: 34, rajadaKmh: 58, direcaoGraus: 190 },
    { em: '2026-12-13T01:00:00-03:00', ventoKmh: 28, rajadaKmh: 46, direcaoGraus: 185 },
  ],
  dias: [
    {
      data: '2026-12-12',
      rotulo: 'Hoje',
      condicao: 'tempestade',
      descricao: 'Tempestade com raios',
      tempMinC: 19,
      tempMaxC: 26,
      chuvaMm: 12.4,
      probChuvaPct: 85,
      ventoMaxKmh: 45,
      rajadaMaxKmh: 90,
    },
    {
      data: '2026-12-13',
      rotulo: 'Amanhã',
      condicao: 'chuva_forte',
      descricao: 'Chuva forte',
      tempMinC: 18,
      tempMaxC: 24,
      chuvaMm: 35,
      probChuvaPct: 90,
      ventoMaxKmh: 32,
      rajadaMaxKmh: 55,
    },
    {
      data: '2026-12-14',
      rotulo: 'Segunda',
      condicao: 'parcialmente_nublado',
      descricao: 'Parcialmente nublado',
      tempMinC: 17,
      tempMaxC: 27,
      chuvaMm: 0,
      probChuvaPct: 10,
      ventoMaxKmh: 18,
      rajadaMaxKmh: 30,
    },
  ],
  itens: [
    { rotulo: 'Vento hoje', valor: '90 km/h' },
    { rotulo: 'Chuva domingo', valor: '35 mm' },
    { rotulo: 'Segunda', valor: 'Sem chuva' },
  ],
};

export const ABRIGOS_EXEMPLO: Abrigo[] = [
  {
    id: 'edmar-fetter',
    nome: 'Escola Estadual Edmar Fetter',
    nomeCurto: 'Escola Edmar Fetter',
    endereco: 'Rua Cinco, 100',
    bairro: 'Laranjal',
    lat: -31.77,
    lng: -52.236,
    capacidade: 120,
    ocupadas: 86,
    ocupacaoAtualizadaEm: '2026-12-12T14:20:00-03:00',
    aberto: true,
    aceitaAnimais: true,
    recursos: 'Tem água, colchões e equipe de acolhimento. Leve documentos e remédios de uso contínuo.',
  },
  {
    id: 'aabb',
    nome: 'Ginásio da antiga AABB',
    nomeCurto: 'Ginásio da antiga AABB',
    endereco: 'Endereço a confirmar',
    bairro: 'Centro',
    lat: -31.765,
    lng: -52.3145,
    capacidade: 100,
    ocupadas: 74,
    ocupacaoAtualizadaEm: '2026-12-12T14:10:00-03:00',
    aberto: true,
    aceitaAnimais: false,
    recursos: 'Tem água, colchões e banheiros. Leve documentos e remédios de uso contínuo.',
  },
  {
    id: 'esef-ufpel',
    nome: 'ESEF · UFPel',
    nomeCurto: 'ESEF da UFPel',
    endereco: 'Endereço a confirmar',
    bairro: 'Três Vendas',
    lat: -31.742,
    lng: -52.3195,
    capacidade: 150,
    ocupadas: 110,
    ocupacaoAtualizadaEm: '2026-12-12T14:15:00-03:00',
    aberto: true,
    aceitaAnimais: true,
    recursos: 'Tem água, colchões, cozinha e equipe de saúde. Leve documentos e remédios de uso contínuo.',
  },
  {
    id: 'colonia-z3',
    nome: 'Salão comunitário da Colônia Z3',
    nomeCurto: 'Salão da Colônia Z3',
    endereco: 'Endereço a confirmar',
    bairro: 'Colônia Z3',
    lat: -31.718,
    lng: -52.19,
    capacidade: 60,
    ocupadas: 21,
    ocupacaoAtualizadaEm: '2026-12-12T13:50:00-03:00',
    aberto: true,
    aceitaAnimais: false,
    recursos: 'Tem água e colchões. Leve documentos e remédios de uso contínuo.',
  },
];

export const MAPA_EXEMPLO: DadosMapa = {
  atualizadoEm: '2026-12-12T14:32:00-03:00',
  origem: 'exemplo',
  alagamento: [
    {
      id: 'laranjal',
      nome: 'Laranjal (Santo Antônio, Valverde, Pontal)',
      risco: 'alto',
      contorno: [
        [-31.752, -52.229],
        [-31.755, -52.218],
        [-31.768, -52.212],
        [-31.784, -52.215],
        [-31.79, -52.226],
        [-31.781, -52.232],
        [-31.765, -52.232],
      ],
    },
    {
      id: 'colonia-z3',
      nome: 'Colônia Z3',
      risco: 'alto',
      contorno: [
        [-31.708, -52.197],
        [-31.71, -52.182],
        [-31.72, -52.177],
        [-31.731, -52.186],
        [-31.73, -52.199],
        [-31.719, -52.205],
      ],
    },
    {
      id: 'sao-goncalo',
      nome: 'São Gonçalo e Vila da Palha',
      risco: 'medio',
      contorno: [
        [-31.784, -52.365],
        [-31.781, -52.335],
        [-31.786, -52.3],
        [-31.797, -52.292],
        [-31.802, -52.32],
        [-31.799, -52.362],
      ],
    },
  ],
  ventos: {
    titulo: 'Rajadas de até 90 km/h entre 16h e 22h',
    descricao:
      'A faixa atravessa a cidade de sudoeste para nordeste. Zona sul, Laranjal e Colônia Z3 têm o vento mais forte.',
    contorno: [
      [-31.84, -52.42],
      [-31.76, -52.42],
      [-31.68, -52.15],
      [-31.76, -52.15],
    ],
    rotulo: 'Rajadas de até 90 km/h',
    posicaoRotulo: [-31.738, -52.262],
  },
};

/** Pedido anterior, só para a demonstração da tela Meus pedidos. */
export const PEDIDOS_EXEMPLO: Pedido[] = [
  {
    id: 'exemplo-0388',
    protocolo: 'PRT-2026-0388',
    titulo: 'Árvore com risco de queda',
    situacao: 'arvore',
    endereco: { cep: '', logradouro: '', bairro: 'Areal' },
    responsavel: { nome: '', cpf: '', telefone: '' },
    fotos: [],
    criadoEm: '2026-12-03T10:05:00-03:00',
    enviadoEm: '2026-12-03T10:05:00-03:00',
    estado: 'enviado',
    etapa: 'concluido',
    etapaDesde: '2026-12-05T16:00:00-03:00',
    exemplo: true,
  },
];

/** Usuário simulado do login gov.br (A10). CPF fictício com dígitos verificadores válidos. */
export const USUARIO_GOVBR_SIMULADO = {
  nome: 'Joana da Silva Pereira',
  primeiroNome: 'Joana',
  cpf: '123.456.789-09',
  telefone: '(53) 98123-4567',
};

/** Contorno aproximado de referências geográficas, usado como fundo quando os tiles não carregam. */
export const FUNDO_OFFLINE = {
  lagoa: [
    [-31.6, -52.14],
    [-31.7, -52.16],
    [-31.74, -52.192],
    [-31.76, -52.212],
    [-31.785, -52.217],
    [-31.8, -52.214],
    [-31.87, -52.2],
    [-31.87, -51.98],
    [-31.6, -51.98],
  ] as [number, number][],
  canal: [
    [-31.795, -52.47],
    [-31.8, -52.41],
    [-31.804, -52.36],
    [-31.806, -52.3],
    [-31.802, -52.25],
    [-31.8, -52.214],
  ] as [number, number][],
  arroio: [
    [-31.66, -52.31],
    [-31.7, -52.295],
    [-31.73, -52.28],
    [-31.76, -52.262],
    [-31.79, -52.25],
    [-31.803, -52.245],
  ] as [number, number][],
  rotulos: [
    { nome: 'Centro', lat: -31.769, lng: -52.338 },
    { nome: 'Três Vendas', lat: -31.728, lng: -52.35 },
    { nome: 'Fragata', lat: -31.753, lng: -52.375 },
    { nome: 'Areal', lat: -31.762, lng: -52.29 },
    { nome: 'Laranjal', lat: -31.758, lng: -52.245 },
    { nome: 'São Gonçalo', lat: -31.79, lng: -52.335 },
    { nome: 'Colônia Z3', lat: -31.703, lng: -52.21 },
    { nome: 'Lagoa dos Patos', lat: -31.75, lng: -52.162 },
  ],
};
