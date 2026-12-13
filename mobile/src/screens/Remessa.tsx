import { useEffect, useState } from 'preact/hooks';
import { CabecalhoSimples, NavInferior } from '../components/Estrutura';

interface Delivery {
  id: string; estado: string; podeAssumir: boolean; protocolo: string; previstaEm: string | null;
  orientacoes?: string; recebedor?: string; deposito?: string; endereco?: string;
  itens: { nome: string; unidade: string; quantidade: string }[];
  eventos: { etapa: string; descricao: string; criado_em: string }[];
}
const labels: Record<string, string> = { liberada: 'Preparada para retirada', assumida: 'Responsável a caminho do depósito', em_transporte: 'Entrega a caminho', entregue: 'Entrega concluída', cancelada: 'Entrega cancelada', devolvida: 'Materiais devolvidos ao depósito' };
export function EntregaPorCodigo({ cidadao = false }: { cidadao?: boolean }) {
  const role = cidadao ? 'cidadao' : 'executor';
  const endpoint = `/api/mobile/remessas?papel=${role}`;
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [code, setCode] = useState(''), [error, setError] = useState('');
  const [busy, setBusy] = useState(false), [online, setOnline] = useState(navigator.onLine);
  const [proof, setProof] = useState(''), [confirmed, setConfirmed] = useState(false), [problem, setProblem] = useState('');
  const [showProblem, setShowProblem] = useState(false), [updated, setUpdated] = useState('');
  const [history, setHistory] = useState<{ id: string; protocolo: string; estado: string }[]>([]);
  useEffect(() => {
    let active = true;
    fetch(endpoint, { cache: 'no-store', credentials: 'same-origin' }).then(async r => { if (r.ok && active) setDelivery(await r.json()); }).catch(() => {});
    if (cidadao) fetch(`${endpoint}&lista=1`, { cache: 'no-store' }).then(async r => { if (r.ok && active) setHistory((await r.json()).items); }).catch(() => {});
    const status = () => setOnline(navigator.onLine);
    addEventListener('online', status); addEventListener('offline', status);
    return () => { active = false; removeEventListener('online', status); removeEventListener('offline', status); };
  }, [endpoint, cidadao]);
  useEffect(() => {
    if (!delivery || !online) return;
    const source = new EventSource(`/api/mobile/remessas/stream?papel=${role}&id=${delivery.id}`);
    source.onmessage = e => { const next = JSON.parse(e.data); if (next.error) { setError(next.error); source.close(); } else { setDelivery(next); setUpdated(new Date().toLocaleTimeString('pt-BR')); } };
    source.onerror = () => setUpdated('Reconectando…');
    return () => source.close();
  }, [delivery?.id, role, online]);
  async function action(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true); setError('');
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Não foi possível atualizar a entrega.');
      setDelivery(action === 'sair' ? null : result); setCode(''); setShowProblem(false); setProblem('');
      if (cidadao) { const list = await fetch(`${endpoint}&lista=1`); if (list.ok) setHistory((await list.json()).items); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Sem conexão. Tente novamente quando a internet voltar.'); }
    finally { setBusy(false); }
  }
  return <section class="secao remessa-mobile">
    <h2 class="titulo-secao">{cidadao ? 'Acompanhar entregas de recursos' : 'Realizar entrega'}</h2>
    {!online && <p role="status" class="aviso-info">Sem conexão. As ações serão liberadas quando a internet voltar.</p>}
    {error && <p class="aviso-info" role="alert">{error}</p>}
    {!delivery ? <form class="cartao secao" onSubmit={e => { e.preventDefault(); void action('entrar', { codigo: code }); }}>
      <label for={`codigo-${role}`}>{cidadao ? 'Código de acompanhamento recebido pelo WhatsApp' : 'Código da remessa recebido pelo WhatsApp'}</label>
      <input id={`codigo-${role}`} class="remessa-input" value={code} maxLength={32} autoComplete="off" autoCapitalize="characters" required onInput={e => setCode(e.currentTarget.value)} />
      <button class="btn" disabled={busy || !online}>{busy ? 'Acessando…' : 'Acessar entrega'}</button>
    </form> : <article class="cartao secao">
      <strong>{delivery.protocolo}</strong><h3>{labels[delivery.estado] || delivery.estado}</h3>
      {delivery.previstaEm && <p>Previsão: {new Date(delivery.previstaEm).toLocaleString('pt-BR')}</p>}
      {delivery.endereco && <p><strong>Destino:</strong> {delivery.endereco}</p>}
      {delivery.recebedor && <p><strong>Recebedor:</strong> {delivery.recebedor}</p>}
      {delivery.deposito && <p><strong>Retirada:</strong> {delivery.deposito}</p>}
      {delivery.orientacoes && <p>{delivery.orientacoes}</p>}
      <ul>{delivery.itens.map(item => <li key={item.nome}>{item.quantidade} {item.unidade} · {item.nome}</li>)}</ul>
      {!cidadao && <>
        {delivery.podeAssumir ? <button class="btn" disabled={busy || !online} onClick={() => void action('assumir')}>Assumir remessa</button>
          : delivery.estado === 'assumida' ? <button class="btn" disabled={busy || !online} onClick={() => void action('retirar')}>Confirmar retirada e iniciar transporte</button>
          : delivery.estado === 'em_transporte' ? <form class="secao" onSubmit={e => { e.preventDefault(); void action('concluir', { comprovante: proof, confirmacao: confirmed }); }}>
            <label for="recebimento">Confirmação do recebimento</label><textarea id="recebimento" class="remessa-input" placeholder="Nome de quem recebeu e observações da entrega" required minLength={5} maxLength={1000} value={proof} onInput={e => setProof(e.currentTarget.value)} />
            <label><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.currentTarget.checked)} /> Confirmo que todos os materiais desta remessa foram recebidos.</label>
            <button class="btn" disabled={busy || !online}>Concluir entrega</button>
          </form> : null}
        {!delivery.podeAssumir && ['assumida', 'em_transporte'].includes(delivery.estado) && <button class="btn btn--sec" onClick={() => setShowProblem(!showProblem)}>Informar problema</button>}
        {showProblem && <form class="secao" onSubmit={e => { e.preventDefault(); void action('problema', { descricao: problem }); }}><label for="problema">O que aconteceu?</label><textarea class="remessa-input" id="problema" value={problem} required minLength={5} maxLength={1000} onInput={e => setProblem(e.currentTarget.value)} /><button class="btn" disabled={busy || !online}>Enviar à Defesa Civil</button></form>}
      </>}
      <h3>Andamento</h3><ol class="remessa-timeline">{delivery.eventos.map((event, i) => <li key={i}><time>{new Date(event.criado_em).toLocaleString('pt-BR')}</time><p>{event.descricao}</p></li>)}</ol>
      <p class="legenda-texto">{online ? `Atualização automática · ${updated || 'conectando'}` : 'Dados da última atualização; aguardando conexão.'}</p>
      <button class="btn btn--sec" disabled={busy} onClick={() => void action('sair')}>{cidadao ? 'Acompanhar outra entrega' : 'Sair desta remessa'}</button>
    </article>}
    {cidadao && history.length > 0 && <div class="cartao secao"><h3>Entregas vinculadas neste aparelho</h3>{history.map(item => <button class="btn btn--sec" key={item.id} disabled={busy || !online} onClick={async () => { const r = await fetch(`${endpoint}&id=${item.id}`); if (r.ok) setDelivery(await r.json()); else setError('Acesso expirado. Informe o código novamente.'); }}>{item.protocolo} · {labels[item.estado] || item.estado}</button>)}</div>}
  </section>;
}
export function Remessa() {
  return <div class="tela tela--cinza"><CabecalhoSimples titulo="Realizar entrega" /><main id="conteudo" class="conteudo conteudo--compacto"><EntregaPorCodigo /></main><NavInferior atual="inicio" /></div>;
}
