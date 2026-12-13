"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
type Delivery = { id: string; status: string; familyOccurrenceId: string; protocolNumber: string; familyName: string; items: { name: string; planned: number; unit: string }[] };
type Resources = { deliveries: Delivery[]; deposits: { id: string; name: string }[]; recipients: { id: string; name: string; family_occurrence_id: string }[] };
type Row = { id: string; entrega_id: string; estado: string; numero: string; notificacoes_pendentes: string; eventos: { etapa: string; descricao: string; criado_em: string }[] };
export function RemessasPanel() {
  const [data, setData] = useState<{ items: Row[]; whatsappConfigured: boolean } | null>(null);
  const [resources, setResources] = useState<Resources>({ deliveries: [], deposits: [], recipients: [] });
  const [deliveryId, setDeliveryId] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [codes, setCodes] = useState<{ codigo: string; acompanhamento: string } | null>(null);
  const [management, setManagement] = useState<{ id: string; action: string } | null>(null);
  const [lastUpdated, setLastUpdated] = useState("");
  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([fetch("/api/remessas", { cache: "no-store" }), fetch("/api/entregas", { cache: "no-store" })]);
      const [rows, options] = await Promise.all([a.json(), b.json()]);
      if (!a.ok || !b.ok) throw new Error(rows.error || options.error || "Não foi possível atualizar as entregas.");
      setData(rows); setResources(options); setLastUpdated(new Date().toLocaleTimeString("pt-BR"));
    } catch (e) { setError(e instanceof Error ? e.message : "Falha de conexão."); }
  }, []);
  useEffect(() => { void load(); const timer = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 3000); return () => clearInterval(timer); }, [load]);
  const selected = resources.deliveries.find(d => d.id === deliveryId);
  async function post(input: Record<string, unknown>) {
    const response = await fetch("/api/remessas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
    const result = await response.json(); if (!response.ok) throw new Error(result.error || "Falha ao salvar.");
    if (result.codigo) setCodes(result);
    window.dispatchEvent(new Event("remessas-atualizadas"));
    await load();
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setCodes(null);
    const element = e.currentTarget;
    const form = new FormData(element);
    try { await post(Object.fromEntries(form.entries())); setDeliveryId(""); element.reset(); }
    catch (e) { setError(e instanceof Error ? e.message : "Falha ao liberar."); }
    finally { setBusy(false); }
  }
  return <section className="registry-panel remessas-panel" aria-labelledby="remessas-title"><h2 id="remessas-title">Remessas por código</h2><p>Libere uma entrega para retirada e envie o código ao responsável pelo transporte. A baixa ocorre na retirada dos materiais.</p>
    {error && <p role="alert" className="auth-message">{error}</p>}
    {data && !data.whatsappConfigured && <p className="auth-message">Envio automático do WhatsApp aguardando configuração. Você pode copiar os códigos abaixo e enviá-los aos destinatários.</p>}
    {codes && <div className="registry-success" role="status"><p><strong>Código do trabalhador:</strong> <code>{codes.codigo}</code></p><p><strong>Código de acompanhamento do cidadão:</strong> <code>{codes.acompanhamento}</code></p><p>Envie cada código apenas ao seu destinatário. Os códigos não serão exibidos novamente.</p><button className="dashboard-button dashboard-button-secondary" onClick={() => setCodes(null)}>Fechar códigos</button></div>}
    <form onSubmit={submit} className="registry-form"><input type="hidden" name="action" value="liberar" /><fieldset className="registry-fields" disabled={busy}>
      <label className="form-field">Entrega preparada *<select className="form-control" name="entregaId" required value={deliveryId} onChange={e => setDeliveryId(e.target.value)}><option value="">Selecione uma entrega</option>{resources.deliveries.filter(d => d.status === "planejada" && !data?.items.some(r => r.entrega_id === d.id)).map(d => <option value={d.id} key={d.id}>{d.protocolNumber} · {d.familyName}</option>)}</select></label>
      <label className="form-field">Depósito de retirada *<select className="form-control" name="depositoId" required><option value="">Selecione</option>{resources.deposits.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label className="form-field">Pessoa que receberá os materiais *<select key={deliveryId} className="form-control" name="recebedorId" required><option value="">Selecione</option>{resources.recipients.filter(p => p.family_occurrence_id === selected?.familyOccurrenceId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label className="form-field">WhatsApp do trabalhador *<input className="form-control" name="telefoneTrabalhador" type="tel" placeholder="5553999999999" required maxLength={30} /></label>
      <label className="form-field">WhatsApp do cidadão *<input className="form-control" name="telefoneCidadao" type="tel" placeholder="5553999999999" required maxLength={30} /></label>
      <label className="form-field registry-wide">Orientações para a entrega<textarea className="form-control" name="orientacoes" maxLength={2000} /></label>
    </fieldset>{selected && <ul>{selected.items.map((item, i) => <li key={i}>{item.name}: {item.planned} {item.unit}</li>)}</ul>}<button className="dashboard-button" disabled={busy || !selected}>{busy ? "Liberando…" : "Liberar remessa e gerar códigos"}</button></form>
    <p className="registry-hint">Atualização automática a cada 3 segundos enquanto esta tela estiver aberta. Última atualização: {lastUpdated || "aguardando"}.</p>
    {data?.items.map(row => <article className="remessa-card" key={row.id}><h3>{row.numero} · {row.estado.replaceAll("_", " ")}</h3><p>{row.notificacoes_pendentes} notificação(ões) aguardando envio.</p><ol>{row.eventos?.map((event, index) => <li key={index}><strong>{new Date(event.criado_em).toLocaleString("pt-BR")}</strong> — {event.descricao}</li>)}</ol>
      <div className="registry-actions">{["liberada", "assumida", "em_transporte"].includes(row.estado) && <button className="dashboard-button dashboard-button-secondary" onClick={() => setManagement({ id: row.id, action: "reemitir" })}>Substituir códigos / responsável</button>}{["liberada", "assumida"].includes(row.estado) && <button className="dashboard-button dashboard-button-secondary" onClick={() => setManagement({ id: row.id, action: "cancelar" })}>Cancelar remessa</button>}{row.estado === "em_transporte" && <button className="dashboard-button dashboard-button-secondary" onClick={() => setManagement({ id: row.id, action: "devolver" })}>Registrar devolução integral</button>}</div>
      {management?.id === row.id && <form onSubmit={async e => { e.preventDefault(); const form = new FormData(e.currentTarget); setBusy(true); setError(""); try { await post({ ...management, motivo: form.get("motivo"), telefoneTrabalhador: form.get("telefoneTrabalhador") }); setManagement(null); } catch (err) { setError(err instanceof Error ? err.message : "Falha na operação."); } finally { setBusy(false); } }}><label className="form-field">{management.action === "devolver" ? "Confirme que todos os materiais retornaram ao depósito e informe o motivo" : "Motivo da alteração"}<input name="motivo" className="form-control" required minLength={5} maxLength={1000} /></label>{management.action === "reemitir" && <label className="form-field">WhatsApp do novo responsável (opcional)<input name="telefoneTrabalhador" className="form-control" type="tel" maxLength={30} placeholder="55 + DDD + número; vazio para manter o contato" /></label>}<div className="registry-actions"><button className="dashboard-button" disabled={busy}>Confirmar</button><button className="dashboard-button dashboard-button-secondary" type="button" onClick={() => setManagement(null)}>Voltar</button></div></form>}
    </article>)}
  </section>;
}
