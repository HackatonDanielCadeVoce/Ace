/**
 * Pedidos de laudo: rascunho, protocolo local e fila de envio offline.
 * Pedido criado sem internet fica com estado "pendente" e é enviado sozinho
 * quando a conexão volta (evento "online" e ao abrir o app).
 */
import { enviarPedido, SemConexao } from './api';
import { apagar, gravar, ler, useSalvo } from './armazenamento';
import { PEDIDOS_EXEMPLO } from './dados/exemplo';
import type { Pedido, RascunhoLaudo, SituacaoMoradia } from './tipos';

const CHAVE_PEDIDOS = 'pedidos';
const CHAVE_RASCUNHO = 'rascunho-laudo';
const CHAVE_SEQUENCIA = 'protocolo-seq';

export const TEXTO_SITUACAO: Record<SituacaoMoradia, string> = {
  desabamento: 'Risco de desabamento ou deslizamento',
  alagamento: 'Área que alaga com frequência',
  irregular: 'Ocupação irregular',
  outra: 'Outra situação de risco',
};

export const RASCUNHO_VAZIO: RascunhoLaudo = {
  endereco: { cep: '', logradouro: '', bairro: '' },
  responsavel: { nome: '', cpf: '', telefone: '' },
  fotos: [],
  declaracao: false,
};

export const usePedidos = () => useSalvo<Pedido[]>(CHAVE_PEDIDOS, PEDIDOS_EXEMPLO);
export const useRascunho = () => useSalvo<RascunhoLaudo>(CHAVE_RASCUNHO, RASCUNHO_VAZIO);

export function lerRascunho(): RascunhoLaudo {
  return ler<RascunhoLaudo>(CHAVE_RASCUNHO, RASCUNHO_VAZIO);
}

/** Salva o rascunho. Retorna false se faltar espaço no aparelho (fotos grandes). */
export function salvarRascunho(r: RascunhoLaudo): boolean {
  return gravar(CHAVE_RASCUNHO, r);
}

export function descartarRascunho(): void {
  apagar(CHAVE_RASCUNHO);
}

function lerPedidos(): Pedido[] {
  return ler<Pedido[]>(CHAVE_PEDIDOS, PEDIDOS_EXEMPLO);
}

function atualizarPedido(id: string, mudanca: Partial<Pedido>): void {
  gravar(
    CHAVE_PEDIDOS,
    lerPedidos().map((p) => (p.id === id ? { ...p, ...mudanca } : p)),
  );
}

/**
 * Número de protocolo gerado no aparelho (PRT-AAAA-NNNN), para a pessoa ter
 * uma referência mesmo sem internet. O backend confirma ou substitui ao receber.
 */
function novoProtocolo(): string {
  const seq = ler<number>(CHAVE_SEQUENCIA, 412);
  gravar(CHAVE_SEQUENCIA, seq + 1);
  return `PRT-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
}

function novoId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Cria o pedido a partir do rascunho, coloca na fila e tenta enviar. */
export async function criarPedido(r: RascunhoLaudo): Promise<Pedido> {
  const agora = new Date().toISOString();
  const situacao = r.situacao ?? 'outra';
  const pedido: Pedido = {
    id: novoId(),
    protocolo: novoProtocolo(),
    titulo: 'Laudo da moradia',
    situacao,
    endereco: r.endereco,
    responsavel: r.responsavel,
    fotos: r.fotos,
    criadoEm: agora,
    estado: 'pendente',
    etapa: 'recebido',
  };
  let ok = gravar(CHAVE_PEDIDOS, [pedido, ...lerPedidos()]);
  if (!ok) {
    // Sem espaço para as fotos: guarda o pedido sem elas para não perder os dados.
    pedido.fotos = [];
    ok = gravar(CHAVE_PEDIDOS, [pedido, ...lerPedidos()]);
  }
  descartarRascunho();
  await enviarUm(pedido.id);
  return lerPedidos().find((p) => p.id === pedido.id) ?? pedido;
}

async function enviarUm(id: string): Promise<boolean> {
  const p = lerPedidos().find((x) => x.id === id);
  if (!p || p.estado === 'enviado') return true;
  atualizarPedido(id, { estado: 'enviando' });
  try {
    const r = await enviarPedido(p);
    atualizarPedido(id, {
      estado: 'enviado',
      protocolo: r.protocolo,
      enviadoEm: r.recebidoEm,
      etapa: r.etapa,
      etapaDesde: r.recebidoEm,
    });
    return true;
  } catch (e) {
    atualizarPedido(id, { estado: 'pendente' });
    if (!(e instanceof SemConexao)) console.warn('Falha ao enviar pedido', e);
    return false;
  }
}

let sincronizando = false;

/** Envia todos os pedidos pendentes. Retorna quantos foram enviados. */
export async function sincronizarFila(): Promise<number> {
  if (sincronizando || !navigator.onLine) return 0;
  sincronizando = true;
  let enviados = 0;
  try {
    // Pedidos que ficaram "enviando" (app fechado no meio) voltam para a fila.
    for (const p of lerPedidos().filter((x) => x.estado !== 'enviado')) {
      if (await enviarUm(p.id)) enviados++;
    }
  } finally {
    sincronizando = false;
  }
  return enviados;
}

export function pendentes(lista: Pedido[]): Pedido[] {
  return lista.filter((p) => p.estado !== 'enviado');
}

export function emAndamento(lista: Pedido[]): Pedido[] {
  return lista.filter((p) => p.etapa !== 'concluido');
}
