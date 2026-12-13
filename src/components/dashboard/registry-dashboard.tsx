"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { registries, registryDefinition, locationFields, type RegistryKind, type RegistryField } from "@/lib/registry-definitions";

type Item = Record<string, unknown> & { id: string; nome: string };
type Data = { items: Item[]; total: number; page: number; pageSize: number; typeOptions: { id: string; nome: string; ativo: boolean }[] };
function defaults(kind: RegistryKind): Record<string, unknown> {
  return { fracionavel: true, ativo: true, situacao: "monitoramento", tipos: [], municipio: "Pelotas", uf: "RS", ...(kind === "abrigos" ? { capacidade_cadastrada: "0" } : {}) };
}
function localDate(value: unknown) {
  if (!value) return "";
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
}
export function RegistryDashboard({ kind }: { kind: RegistryKind }) {
  const definition = registryDefinition(kind);
  const fields = [...definition.fields, ...(definition.location ? locationFields : [])];
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>(defaults(kind));
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    fetch(`/api/cadastros/${kind}?search=${encodeURIComponent(query)}&page=${page}`, { signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Falha ao carregar cadastros.");
        setData(result);
      }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Falha ao carregar cadastros."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [kind, query, page, revision]);
  function clear() { setSelected(null); setForm(defaults(kind)); }
  function edit(item: Item) {
    const values: Record<string, unknown> = { ...item, motivo: "" };
    fields.filter(field => field.type === "datetime-local").forEach(field => { values[field.key] = localDate(item[field.key]); });
    setSelected(item.id); setForm(values); setNotice("");
    document.getElementById("registry-form-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function save(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload: Record<string, unknown> = { ...form, ...(selected ? { id: selected } : {}) };
      for (const field of fields) if (field.type === "datetime-local" && payload[field.key]) payload[field.key] = new Date(String(payload[field.key])).toISOString();
      const response = await fetch(`/api/cadastros/${kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível salvar.");
      setNotice(selected ? "Cadastro atualizado." : "Cadastro incluído.");
      clear(); setPage(1); setRevision(value => value + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); }
    finally { setSaving(false); }
  }
  function renderField(field: RegistryField) {
    const id = `registry-${field.key}`;
    const value = form[field.key];
    const common = { id, name: field.key, required: field.required, disabled: saving, className: "form-control" };
    const change = (value: unknown) => setForm(previous => ({ ...previous, [field.key]: value }));
    if (field.type === "checkbox") return <label className="registry-checkbox" key={field.key} htmlFor={id}><input id={id} name={field.key} type="checkbox" checked={value === true} disabled={saving} onChange={e => change(e.target.checked)} />{field.label}</label>;
    if (field.type === "types") return <fieldset className="registry-type-options" key={field.key}><legend>{field.label} *</legend>
      {!data?.typeOptions.length && <p>Cadastre um tipo de ocorrência antes de criar eventos.</p>}
      {data?.typeOptions.map(type => <label className="registry-checkbox" key={type.id}><input type="checkbox" value={type.id} checked={Array.isArray(value) && value.includes(type.id)} disabled={saving || (!type.ativo && !(Array.isArray(value) && value.includes(type.id)))} onChange={e => change(e.target.checked ? [...(Array.isArray(value) ? value : []), type.id] : (Array.isArray(value) ? value : []).filter(id => id !== type.id))} />{type.nome}{!type.ativo ? " (inativo)" : ""}</label>)}
    </fieldset>;
    return <div className={`form-field ${field.type === "textarea" ? "registry-wide" : ""}`} key={field.key}><label htmlFor={id}>{field.label}{field.required ? " *" : ""}</label>
      {field.type === "select" ? <select {...common} value={String(value ?? "")} onChange={e => change(e.target.value)}>{field.options?.map(option => <option key={option} value={option}>{option.charAt(0).toUpperCase() + option.slice(1)}</option>)}</select>
        : field.type === "textarea" ? <textarea {...common} maxLength={5000} rows={3} value={String(value ?? "")} onChange={e => change(e.target.value)} />
          : <input {...common} type={field.type || "text"} maxLength={500} min={field.min} max={field.max} step={field.key === "capacidade_cadastrada" ? "1" : "any"} value={String(value ?? "")} onChange={e => change(e.target.value)} />}
    </div>;
  }
  return <div className="registry-dashboard">
    <nav className="registry-tabs" aria-label="Tipos de cadastro">{(Object.keys(registries) as RegistryKind[]).map(item => <Link key={item} href={`/cadastros?tipo=${item}`} aria-current={item === kind ? "page" : undefined}>{registries[item].label}</Link>)}</nav>
    <p className="registry-context">{definition.scoped ? "Este cadastro pertence ao seu órgão. " : "Este catálogo é compartilhado entre os órgãos autorizados. "}Alterações são registradas com autoria no histórico.</p>
    {error && <p className="auth-message" role="alert">{error}</p>}
    {notice && <p className="registry-success" role="status">{notice}</p>}
    <section className="registry-panel" aria-labelledby="registry-form-title">
      <h2 id="registry-form-title">{selected ? "Editar cadastro" : "Novo cadastro"}</h2>
      <p className="registry-hint">Campos com * são obrigatórios.{kind !== "eventos" ? " Desative os registros que não devem mais ser usados; o histórico será preservado." : " Ao terminar um evento, altere sua situação para encerrado e informe o fim quando conhecido."}</p>
      <form onSubmit={save} className="registry-form"><fieldset disabled={saving} className="registry-fields">{fields.map(renderField)}
        {selected && <div className="form-field registry-wide"><label htmlFor="registry-reason">Motivo da alteração *</label><input id="registry-reason" className="form-control" required minLength={5} maxLength={500} value={String(form.motivo ?? "")} onChange={e => setForm(previous => ({ ...previous, motivo: e.target.value }))} /></div>}
      </fieldset><div className="registry-actions"><button className="dashboard-button" disabled={saving || loading || (kind === "eventos" && !data?.typeOptions.length)} type="submit">{saving ? "Salvando…" : selected ? "Salvar alterações" : "Cadastrar"}</button>
        {selected && <button className="dashboard-button dashboard-button-secondary" disabled={saving} type="button" onClick={clear}>Cancelar edição</button>}</div></form>
    </section>
    <section className="registry-panel" aria-labelledby="registry-list-title"><h2 id="registry-list-title">Cadastros registrados</h2>
      <form className="registry-search" onSubmit={e => { e.preventDefault(); setPage(1); setQuery(search); }}><label className="sr-only" htmlFor="registry-search">Buscar por nome</label><input id="registry-search" className="form-control" placeholder="Buscar por nome" maxLength={200} value={search} onChange={e => setSearch(e.target.value)} /><button className="dashboard-button dashboard-button-secondary">Buscar</button></form>
      {loading ? <p role="status">Carregando cadastros…</p> : !data?.items.length ? <p>Nenhum cadastro encontrado.</p> : <><div className="registry-table-scroll"><table className="registry-table"><thead><tr><th>Nome</th><th>{kind === "eventos" ? "Período" : "Informações"}</th><th>Situação</th><th>Ações</th></tr></thead><tbody>{data.items.map(item => <tr key={item.id}><td>{item.nome}</td><td>{kind === "eventos" ? `${new Date(String(item.inicio)).toLocaleString("pt-BR")} — ${item.fim ? new Date(String(item.fim)).toLocaleString("pt-BR") : "Em aberto"}` : String(item.organizacao || item.bairro || item.tipo || item.contato || item.documento || item.codigo || item.descricao || "—")}</td><td>{kind === "eventos" ? String(item.situacao) : item.ativo ? "Ativo" : "Inativo"}</td><td><button className="dashboard-button dashboard-button-secondary" disabled={saving} onClick={() => edit(item)} aria-label={`Editar ${item.nome}`}>Editar</button></td></tr>)}</tbody></table></div>
        <div className="registry-pagination"><span>{data.total} cadastro(s) · Página {data.page} de {Math.max(1, Math.ceil(data.total / data.pageSize))}</span><button className="dashboard-button dashboard-button-secondary" disabled={page <= 1 || saving} onClick={() => setPage(value => value - 1)}>Anterior</button><button className="dashboard-button dashboard-button-secondary" disabled={page * data.pageSize >= data.total || saving} onClick={() => setPage(value => value + 1)}>Próxima</button></div></>}
    </section>
  </div>;
}
