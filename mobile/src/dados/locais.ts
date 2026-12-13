import type { Abrigo } from '../tipos';

// Cadastro histórico municipal de maio/2024. Não indica operação ativa.
function local(id: string, nome: string, endereco: string, bairro: string, lat: number, lng: number): Abrigo {
  return { id, nome, nomeCurto: nome, endereco, bairro, lat, lng, aberto: false,
    capacidade: 0, ocupadas: 0, ocupacaoAtualizadaEm: '', aceitaAnimais: false, recursos: '' };
}
export const locaisHistoricos = [
  local('edmar-fetter', 'Escola Edmar Fetter', 'Rua Cinco, 100', 'Laranjal', -31.7638, -52.2385),
  local('aabb', 'Ginásio da antiga AABB', 'Rua Alberto Rosa, 580', 'Centro', -31.7782, -52.3372),
  local('esef-ufpel', 'ESEF UFPel', 'Rua Luís de Camões, 625', 'Três Vendas', -31.7453, -52.3376),
  local('colonia-z3', 'Salão Paroquial João Paulo II', 'Colônia de Pescadores Z3', 'Colônia Z3', -31.6995, -52.1568),
];
