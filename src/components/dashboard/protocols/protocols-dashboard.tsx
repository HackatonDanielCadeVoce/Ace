"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useId, useRef, useState } from "react";

import {
  protocolFilterIds,
  type ProtocolFilter,
  type ProtocolListData,
  type ProtocolListQuery,
} from "@/lib/protocol-contracts";
import type { ActiveAgencyOption } from "@/lib/protocol-creation";

import { DashboardHeader } from "../dashboard-header";
import { DashboardDataTable } from "../data-table";
import { FilterChipBar } from "../filter-chip-bar";
import { DashboardIcon } from "../icon";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
  FormField,
  StatusBadge,
} from "../ui";

const PROTOCOL_TYPES = [
  { codigo: "risco_desabamento", label: "Risco de desabamento" },
  { codigo: "moradia_irregular", label: "Moradia em área irregular" },
  { codigo: "arvore_em_risco", label: "Árvore em risco de queda" },
  { codigo: "queda_arvore", label: "Queda de árvore" },
  { codigo: "incendio", label: "Incêndio residencial" },
  { codigo: "outro", label: "Outro" },
] as const;

const tableHeaders = [
  "Protocolo",
  "Tipo",
  "Bairro",
  "Órgãos envolvidos",
  "Situação",
  "Próximo passo",
  "Prazo",
];

function nextStepForStatus(status: string): string {
  switch (status) {
    case "Vistoria hoje":
      return "Realizar e registrar vistoria hoje";
    case "Vistoria agendada":
      return "Acompanhar vistoria e anexar fotos";
    case "Aguarda órgão":
      return "Acompanhar retorno do órgão parceiro";
    case "Laudo emitido":
      return "Entregar laudo ou encerrar protocolo";
    case "Encerrado":
      return "Concluído (consulta e histórico)";
    case "Cancelado":
      return "Cancelado";
    case "Em análise":
      return "Analisar pedido e agendar vistoria";
    case "Em andamento":
      return "Executar tarefas e registrar vistoria";
    default:
      return "Fazer triagem e definir encaminhamento";
  }
}

const filterLabels: Record<ProtocolFilter, string> = {
  all: "Todos",
  collapse: "Risco de desabamento",
  housing: "Moradia irregular e laudos",
  tree: "Árvore com risco de queda",
  fire: "Incêndio",
  other: "Outros",
};

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

function formatDeadline(value: string | null): string {
  if (!value) return "Sem prazo";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value));
}

interface ProtocolsDashboardProps {
  data: ProtocolListData;
  query: ProtocolListQuery;
  canCreateProtocol?: boolean;
  agencies?: ActiveAgencyOption[];
  simulated?: boolean;
}

export function ProtocolsDashboard({
  data,
  query,
  canCreateProtocol = false,
  agencies = [],
  simulated = false,
}: ProtocolsDashboardProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const typeId = useId();
  const priorityId = useId();
  const purposeId = useId();
  const descId = useId();
  const neighborhoodId = useId();
  const streetId = useId();
  const numberId = useId();
  const cepId = useId();
  const agencyId = useId();
  const requesterNameId = useId();
  const requesterCpfId = useId();
  const requesterPhoneId = useId();

  const [tipoCodigo, setTipoCodigo] = useState("risco_desabamento");
  const [prioridade, setPrioridade] = useState("media");
  const [finalidade, setFinalidade] = useState("");
  const [descricao, setDescricao] = useState("");
  const [bairro, setBairro] = useState("");
  const [logradouro, setLogradouro] = useState("");
  const [numeroImovel, setNumeroImovel] = useState("");
  const [cep, setCep] = useState("");
  const [orgaoEncaminhamentoId, setOrgaoEncaminhamentoId] = useState("");
  const [solicitarLaudo, setSolicitarLaudo] = useState(false);
  const [solicitanteNome, setSolicitanteNome] = useState("");
  const [solicitanteCpf, setSolicitanteCpf] = useState("");
  const [solicitanteTelefone, setSolicitanteTelefone] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const filters = protocolFilterIds.map((id) => ({
    id,
    label: filterLabels[id],
    count: data.counts[id],
  }));
  const activeFilter = {
    id: query.filter,
    label: filterLabels[query.filter],
    count: data.counts[query.filter],
  };

  function navigate(next: Partial<ProtocolListQuery>) {
    const filter = next.filter ?? query.filter;
    const sort = next.sort ?? query.sort;
    const page = next.page ?? data.page;
    const search = new URLSearchParams({
      filter,
      sort,
      page: String(page),
    });

    router.push(`/protocolos-laudos?${search.toString()}`);
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const response = await fetch("/api/interno/protocolos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoCodigo,
          prioridade,
          finalidade: finalidade.trim(),
          descricao: descricao.trim(),
          bairro: bairro.trim(),
          logradouro: logradouro.trim() || undefined,
          numero: numeroImovel.trim() || undefined,
          cep: cep.trim() || undefined,
          orgaoEncaminhamentoId: orgaoEncaminhamentoId || undefined,
          solicitarLaudo,
          solicitanteNome: solicitanteNome.trim() || undefined,
          solicitanteCpf: solicitanteCpf.trim() || undefined,
          solicitanteTelefone: solicitanteTelefone.trim() || undefined,
        }),
      });
      const result = (await response.json()) as {
        id?: string;
        numero?: string;
        error?: string;
      };
      if (!response.ok || !result.numero) {
        setFormError(result.error ?? "Não foi possível criar o protocolo.");
        return;
      }
      dialogRef.current?.close();
      router.push(`/protocolos-laudos/${encodeURIComponent(result.numero)}`);
      router.refresh();
    } catch {
      setFormError("Falha de rede ao abrir o protocolo individual.");
    } finally {
      setBusy(false);
    }
  }

  const tableAction = (
    <label className="protocols-sort">
      Ordenar por
      <select
        onChange={(event) => {
          const value = event.target.value;
          if (
            value === "deadline" ||
            value === "recent" ||
            value === "neighborhood"
          ) {
            navigate({ sort: value, page: 1 });
          }
        }}
        value={query.sort}
      >
        <option value="deadline">Prazo mais próximo</option>
        <option value="recent">Mais recentes</option>
        <option value="neighborhood">Bairro A–Z</option>
      </select>
    </label>
  );

  const rows = data.items.map((protocol) => ({
    id: protocol.id,
    cells: [
      <Link
        className="protocol-reference-button"
        href={`/protocolos-laudos/${encodeURIComponent(protocol.id)}`}
        key={`${protocol.id}-reference`}
      >
        {protocol.id}
      </Link>,
      <span className="protocol-type-cell" key={`${protocol.id}-type`}>
        <DashboardIcon name={protocol.icon} size={20} />
        <span>
          <strong>{protocol.type}</strong>
          <span>Origem: {protocol.origin}</span>
        </span>
      </span>,
      protocol.neighborhood,
      protocol.agencies,
      <StatusBadge
        key={`${protocol.id}-status`}
        variant={protocol.statusVariant}
      >
        {protocol.status === "Laudo emitido" && (
          <DashboardIcon name="check" size={14} />
        )}
        {protocol.status}
      </StatusBadge>,
      <Link
        className="protocol-next-step-link"
        href={`/protocolos-laudos/${encodeURIComponent(protocol.id)}`}
        key={`${protocol.id}-next`}
      >
        {nextStepForStatus(protocol.status)} →
      </Link>,
      protocol.deadlineUrgent ? (
        <strong className="protocol-deadline-urgent" key={`${protocol.id}-deadline`}>
          {formatDeadline(protocol.deadline)}
        </strong>
      ) : (
        formatDeadline(protocol.deadline)
      ),
    ],
  }));

  const kpiPendingVisits = data.items.filter((p) =>
    ["Vistoria hoje", "Vistoria agendada"].includes(p.status),
  ).length;
  const kpiWaitingAgency = data.items.filter(
    (p) => p.status === "Aguarda órgão",
  ).length;
  const kpiIssued = data.items.filter(
    (p) => p.status === "Laudo emitido" || p.status === "Encerrado",
  ).length;
  const kpiUrgent = data.items.filter((p) => p.deadlineUrgent).length;

  const firstItem = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const lastItem = Math.min(data.page * data.pageSize, data.total);

  function exportProtocolsCsv() {
    const header = [
      "Protocolo",
      "Tipo",
      "Bairro",
      "Origem",
      "Órgãos envolvidos",
      "Situação",
      "Prazo",
      "Recebido em",
    ];
    const csvRows = data.items.map((item) => [
      item.id,
      item.type,
      item.neighborhood,
      item.origin,
      item.agencies,
      item.status,
      formatDeadline(item.deadline),
      new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      }).format(new Date(item.receivedAt)),
    ]);
    const csv = [header, ...csvRows]
      .map((row) => row.map(csvCell).join(";"))
      .join("\r\n");
    const file = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `protocolos-laudos-${query.filter}${simulated ? "-demonstracao" : ""}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="protocols-page">
      <DashboardHeader
        action={
          <div className="shelters-header-actions">
            <DashboardButton
              disabled={data.items.length === 0}
              onClick={exportProtocolsCsv}
              variant="secondary"
            >
              <DashboardIcon name="download" size={18} />
              Exportar CSV
            </DashboardButton>
            <DashboardButton
              disabled={!canCreateProtocol || simulated}
              onClick={() => {
                setFormError("");
                dialogRef.current?.showModal();
              }}
              title={
                simulated
                  ? "Criação indisponível na sessão de simulação."
                  : canCreateProtocol
                    ? "Abrir manualmente um novo protocolo individual (W07/W08)."
                    : "Exige permissão protocolo.gerenciar ou ocorrencia.escrever."
              }
            >
              <DashboardIcon name="plus" size={18} />
              Novo protocolo
            </DashboardButton>
          </div>
        }
        description="Desastres individuais · situações isoladas que envolvem um ou mais órgãos"
        title="Protocolos e laudos"
      />
      <section
        aria-label="Resumo operacional dos protocolos"
        className="shelters-kpi-grid"
      >
        <article className="dashboard-card shelters-kpi-card">
          <span className="shelters-kpi-label">Total na fila filtrada</span>
          <strong>{data.total}</strong>
          <small>Clique no protocolo ou no próximo passo para agir</small>
        </article>
        <article
          className={`dashboard-card shelters-kpi-card ${
            kpiPendingVisits > 0 ? "is-alert" : ""
          }`.trim()}
        >
          <span className="shelters-kpi-label">Vistorias agendadas</span>
          <strong>{kpiPendingVisits}</strong>
          <small>Prontos para visita em campo e parecer técnico</small>
        </article>
        <article className="dashboard-card shelters-kpi-card">
          <span className="shelters-kpi-label">Aguardando órgãos</span>
          <strong>{kpiWaitingAgency}</strong>
          <small>Encaminhamentos ativos em secretarias/parceiros</small>
        </article>
        <article className="dashboard-card shelters-kpi-card">
          <span className="shelters-kpi-label">Laudos / Concluídos</span>
          <strong>{kpiIssued}</strong>
          <small>
            {kpiUrgent > 0
              ? `${kpiUrgent} protocolo(s) com prazo urgente (24h)`
              : "Sem prazos vencendo nas próximas 24h"}
          </small>
        </article>
      </section>

      <FilterChipBar
        activeFilter={query.filter}
        ariaLabel="Filtrar protocolos por categoria"
        filters={filters}
        onChange={(filter) => navigate({ filter, page: 1 })}
      />
      <DashboardCard
        className="protocols-table-card"
        labelledBy="protocols-table-title"
      >
        <DashboardSectionHeading
          action={tableAction}
          id="protocols-table-title"
          title={`${activeFilter.count} ${activeFilter.count === 1 ? "protocolo" : "protocolos"}`}
        />
        <DashboardDataTable
          ariaLabel="Protocolos e prazos"
          className="protocols-table-scroll"
          emptyMessage="Nenhum protocolo disponível para os filtros selecionados."
          headers={tableHeaders}
          minimumWidth={900}
          rows={rows}
        />
        <nav aria-label="Paginação de protocolos" className="protocol-pagination">
          <span>
            {data.total === 0
              ? "Nenhum protocolo encontrado"
              : `Exibindo ${firstItem}–${lastItem} de ${data.total}`}
          </span>
          <div>
            <button
              className="dashboard-button dashboard-button-secondary"
              disabled={data.page <= 1}
              onClick={() => navigate({ page: data.page - 1 })}
              type="button"
            >
              Anterior
            </button>
            <button
              className="dashboard-button dashboard-button-secondary"
              disabled={data.page >= data.totalPages}
              onClick={() => navigate({ page: data.page + 1 })}
              type="button"
            >
              Próxima
            </button>
          </div>
        </nav>
      </DashboardCard>

      <dialog
        aria-labelledby={titleId}
        className="nexus-modal nexus-modal--wide"
        ref={dialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={titleId}>Novo protocolo individual</h1>
          <button
            aria-label="Fechar janela"
            className="nexus-modal-close"
            onClick={() => dialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          Registra ocorrência individual, imóvel e protocolo sequencial (
          <code>PRT-AAAA-NNNN</code>) para coordenação entre órgãos e vistoria técnica.
        </p>

        {formError && (
          <p className="stock-error" role="alert">
            {formError}
          </p>
        )}

        <form className="nexus-modal-form" onSubmit={handleCreateSubmit}>
          <div className="nexus-modal-grid">
            <FormField id={typeId} label="Tipo de ocorrência">
              <select
                autoFocus
                className="form-control"
                id={typeId}
                name="tipoCodigo"
                onChange={(e) => setTipoCodigo(e.currentTarget.value)}
                required
                value={tipoCodigo}
              >
                {PROTOCOL_TYPES.map((item) => (
                  <option key={item.codigo} value={item.codigo}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id={priorityId} label="Prioridade">
              <select
                className="form-control"
                id={priorityId}
                name="prioridade"
                onChange={(e) => setPrioridade(e.currentTarget.value)}
                required
                value={prioridade}
              >
                <option value="baixa">Baixa</option>
                <option value="media">Média</option>
                <option value="alta">Alta</option>
                <option value="critica">Crítica</option>
              </select>
            </FormField>
          </div>

          <FormField id={purposeId} label="Finalidade do protocolo">
            <input
              className="form-control"
              id={purposeId}
              maxLength={240}
              minLength={5}
              name="finalidade"
              onChange={(e) => setFinalidade(e.currentTarget.value)}
              placeholder="Ex.: Vistoria técnica por risco de queda de árvore"
              required
              type="text"
              value={finalidade}
            />
          </FormField>

          <FormField id={descId} label="Descrição da situação">
            <textarea
              className="form-control"
              id={descId}
              maxLength={1000}
              minLength={5}
              name="descricao"
              onChange={(e) => setDescricao(e.currentTarget.value)}
              placeholder="Descreva o risco identificado, acesso ao local e urgência."
              required
              rows={3}
              value={descricao}
            />
          </FormField>

          <div className="nexus-modal-grid">
            <FormField id={neighborhoodId} label="Bairro">
              <input
                className="form-control"
                id={neighborhoodId}
                maxLength={120}
                minLength={2}
                name="bairro"
                onChange={(e) => setBairro(e.currentTarget.value)}
                placeholder="Ex.: Três Vendas"
                required
                type="text"
                value={bairro}
              />
            </FormField>

            <FormField id={cepId} label="CEP (opcional)">
              <input
                className="form-control"
                id={cepId}
                inputMode="numeric"
                maxLength={9}
                name="cep"
                onChange={(e) => setCep(e.currentTarget.value)}
                placeholder="96000-000"
                type="text"
                value={cep}
              />
            </FormField>
          </div>

          <div className="nexus-modal-grid">
            <FormField id={streetId} label="Logradouro (opcional)">
              <input
                className="form-control"
                id={streetId}
                maxLength={180}
                name="logradouro"
                onChange={(e) => setLogradouro(e.currentTarget.value)}
                placeholder="Rua / Avenida"
                type="text"
                value={logradouro}
              />
            </FormField>

            <FormField id={numberId} label="Número (opcional)">
              <input
                className="form-control"
                id={numberId}
                maxLength={30}
                name="numero"
                onChange={(e) => setNumeroImovel(e.currentTarget.value)}
                type="text"
                value={numeroImovel}
              />
            </FormField>
          </div>

          {agencies.length > 0 && (
            <FormField
              id={agencyId}
              label="Encaminhamento inicial (opcional)"
            >
              <select
                className="form-control"
                id={agencyId}
                name="orgaoEncaminhamentoId"
                onChange={(e) => setOrgaoEncaminhamentoId(e.currentTarget.value)}
                value={orgaoEncaminhamentoId}
              >
                <option value="">Sem encaminhamento imediato</option>
                {agencies.map((agency) => (
                  <option key={agency.id} value={agency.id}>
                    {agency.sigla ? `${agency.sigla} · ${agency.name}` : agency.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <label className="stock-checkbox">
            <input
              checked={solicitarLaudo}
              name="solicitarLaudo"
              onChange={(e) => setSolicitarLaudo(e.currentTarget.checked)}
              type="checkbox"
            />
            <span>Incluir solicitação de laudo habitacional</span>
          </label>

          <div className="nexus-modal-grid">
            <FormField
              id={requesterNameId}
              label={
                solicitarLaudo
                  ? "Nome do solicitante (obrigatório para laudo)"
                  : "Nome do solicitante (opcional)"
              }
            >
              <input
                className="form-control"
                id={requesterNameId}
                maxLength={120}
                name="solicitanteNome"
                onChange={(e) => setSolicitanteNome(e.currentTarget.value)}
                required={solicitarLaudo}
                type="text"
                value={solicitanteNome}
              />
            </FormField>

            <FormField id={requesterCpfId} label="CPF (opcional)">
              <input
                className="form-control"
                id={requesterCpfId}
                inputMode="numeric"
                maxLength={14}
                name="solicitanteCpf"
                onChange={(e) => setSolicitanteCpf(e.currentTarget.value)}
                placeholder="000.000.000-00"
                type="text"
                value={solicitanteCpf}
              />
            </FormField>
          </div>

          <FormField id={requesterPhoneId} label="Telefone / WhatsApp (opcional)">
            <input
              className="form-control"
              id={requesterPhoneId}
              inputMode="tel"
              maxLength={20}
              name="solicitanteTelefone"
              onChange={(e) => setSolicitanteTelefone(e.currentTarget.value)}
              placeholder="(53) 99999-0000"
              type="tel"
              value={solicitanteTelefone}
            />
          </FormField>

          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => dialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Abrindo..." : "Criar protocolo"}
            </DashboardButton>
          </div>
        </form>
      </dialog>
    </div>
  );
}
