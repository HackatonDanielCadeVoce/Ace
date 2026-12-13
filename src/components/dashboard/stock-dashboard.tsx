"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DashboardButton, DashboardCard, DashboardSectionHeading } from "./ui";

type Named = { id: string; nome: string };
type Material = Named & { codigo: string; unidade: string; saldo: string; deposito: string; deposito_id: string; fracionavel: boolean };
type Data = { materials: Material[]; deposits: Named[]; users: Named[]; people: Named[]; files: Named[]; families: (Named & { protocolo_id: string; numero: string })[]; deliveries: { id: string; numero: string; recebedor: string; material: string; unidade: string; quantidade: string; realizada_em: string }[] };
const empty: Data = { materials: [], deposits: [], users: [], people: [], files: [], families: [], deliveries: [] };
function Select({ label, name, options }: { label: string; name: string; options: { value: string; label: string }[] }) {
  return <label className="stock-field">{label}<select className="form-control" name={name} required defaultValue=""><option value="" disabled>Selecione</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}
export function StockDashboard({ deliveries = false, showForm = true }: { deliveries?: boolean; showForm?: boolean }) {
  const [data, setData] = useState<Data>(empty);
  const [error, setError] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'material'|'entrada'|'entrega'>(deliveries ? 'entrega' : 'material');
  const endpoint = deliveries ? '/api/entregas' : '/api/estoque';
  const refresh = useCallback(async () => { const r = await fetch(endpoint, { cache: 'no-store' }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setData(j); setError(''); }, [endpoint]);
  useEffect(() => { const reload = () => refresh().catch(e => setError(e.message)); reload(); window.addEventListener('focus', reload); return () => window.removeEventListener('focus', reload); }, [refresh]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setMessage(''); setBusy(true);
    const form = e.currentTarget; const fields = new FormData(form);
    const payload: Record<string, string | boolean> = { action: tab };
    fields.forEach((value,key) => { if (typeof value === 'string') payload[key] = value.trim(); });
    if (tab === 'material') payload.fracionavel = fields.has('fracionavel');
    if (tab === 'entrega') { const selected = data.families.find(f => `${f.id}:${f.protocolo_id}` === payload.familia); if (selected) { payload.protocolo = selected.protocolo_id; payload.familia = selected.id; } }
    try { const r = await fetch(endpoint,{ method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); form.reset(); await refresh(); setMessage(tab === 'material' ? 'Material cadastrado.' : tab === 'entrada' ? 'Entrada registrada e saldo atualizado.' : 'Entrega registrada e saldo atualizado.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Erro ao registrar.'); } finally { setBusy(false); }
  }
  const uniqueMaterials = Array.from(new Map(data.materials.map(m => [m.id,m])).values());
  const options = (items: Named[]) => items.map(i => ({value:i.id,label:i.nome}));
  return <div className="stock-page">
    <p className="map-demo-notice">{deliveries ? "A confirmação da entrega desconta automaticamente os materiais do depósito selecionado." : "Cadastro de materiais e entradas. As entregas de recursos atualizam estes saldos automaticamente."}</p>
    {error && <p role="alert" className="stock-error">{error}</p>}{message && <p role="status" className="stock-success">{message}</p>}
    {!deliveries && <DashboardCard labelledBy="stock-list-title"><DashboardSectionHeading id="stock-list-title" title="Materiais por depósito" />
      {!data.deposits.length && !error && <p>Cadastre um depósito no banco para registrar entradas.</p>}
      {data.materials.length ? <div className="stock-table-wrap"><table className="stock-table"><thead><tr><th>Material</th><th>Código</th><th>Depósito</th><th>Saldo</th></tr></thead><tbody>{data.materials.map(m => <tr key={m.id + m.deposito_id}><td>{m.nome}</td><td>{m.codigo}</td><td>{m.deposito}</td><td>{Number(m.saldo).toLocaleString('pt-BR')} {m.unidade}</td></tr>)}</tbody></table></div> : <p>Não há materiais e depósitos disponíveis para mostrar.</p>}
    </DashboardCard>
    }
    {showForm && <DashboardCard labelledBy="stock-form-title"><DashboardSectionHeading id="stock-form-title" title="Registrar operação" />
      {!deliveries && <div className="stock-tabs" role="group" aria-label="Tipo de operação">{([['material','Cadastrar material'],['entrada','Registrar entrada']] as const).map(([id,label]) => <DashboardButton key={id} variant={tab===id?'primary':'secondary'} aria-pressed={tab===id} onClick={() => {setTab(id);setError('');setMessage('');}}>{label}</DashboardButton>)}</div>}
      <form key={tab} className="stock-form" onSubmit={submit}>
        {tab==='material' ? <><label className="stock-field">Código<input className="form-control" name="codigo" maxLength={50} required /></label><label className="stock-field">Nome do material<input className="form-control" name="nome" maxLength={120} required /></label><label className="stock-field">Unidade<input className="form-control" name="unidade" maxLength={30} placeholder="Ex.: unidade, kg" required /></label><label className="stock-checkbox"><input type="checkbox" name="fracionavel" /> Permite quantidade fracionada</label></> : <>
          <Select label="Material" name="material" options={uniqueMaterials.map(m => ({value:m.id,label:`${m.nome} (${m.unidade})`}))} />
          <Select label="Depósito" name="deposito" options={options(data.deposits)} />
          <label className="stock-field">Quantidade<input className="form-control" name="quantidade" type="number" min="0.001" max="999999999999" step="0.001" required /></label>
          <Select label="Responsável pela operação" name="usuario" options={options(data.users)} />
          {tab==='entrega' && <><Select label="Protocolo e família" name="familia" options={data.families.map(f => ({value:`${f.id}:${f.protocolo_id}`,label:`${f.numero} · ${f.nome}`}))} /><Select label="Pessoa que recebeu" name="recebedor" options={options(data.people)} /><Select label="Comprovante disponível" name="comprovante" options={options(data.files)} /><p className="form-field-hint">O protocolo, a família, o recebedor e o comprovante precisam estar cadastrados no banco. A entrega é registrada como realizada.</p></>}
        </>}
        <DashboardButton type="submit" disabled={busy}>{busy?'Registrando…':tab==='material'?'Cadastrar material':tab==='entrada'?'Registrar entrada':'Confirmar entrega'}</DashboardButton>
      </form>
    </DashboardCard>
    }
    {deliveries && <DashboardCard labelledBy="stock-delivery-title"><DashboardSectionHeading id="stock-delivery-title" title="Entregas registradas" />{data.deliveries.length ? <div className="stock-table-wrap"><table className="stock-table"><thead><tr><th>Protocolo</th><th>Recebedor</th><th>Material</th><th>Quantidade</th><th>Data</th></tr></thead><tbody>{data.deliveries.map((d,index)=><tr key={`${d.id}-${index}`}><td>{d.numero}</td><td>{d.recebedor}</td><td>{d.material}</td><td>{Number(d.quantidade).toLocaleString('pt-BR')} {d.unidade}</td><td>{new Date(d.realizada_em).toLocaleString('pt-BR')}</td></tr>)}</tbody></table></div> : <p>Nenhuma entrega registrada.</p>}</DashboardCard>}
  </div>;
}
