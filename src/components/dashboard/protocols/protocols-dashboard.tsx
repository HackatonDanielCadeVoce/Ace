"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  protocolFilterIds,
  type ProtocolFilter,
  type ProtocolListData,
  type ProtocolListQuery,
} from "@/lib/protocol-contracts";

import { DashboardHeader } from "../dashboard-header";
import { DashboardDataTable } from "../data-table";
import { FilterChipBar } from "../filter-chip-bar";
import { DashboardIcon } from "../icon";
import { DashboardButton, DashboardCard, DashboardSectionHeading, StatusBadge } from "../ui";

const tableHeaders = [
  "Protocolo",
  "Tipo",
  "Bairro",
  "Origem",
  "Órgãos envolvidos",
  "Situação",
  "Prazo",
];

const filterLabels: Record<ProtocolFilter, string> = {
  all: "Todos",
  collapse: "Risco de desabamento",
  housing: "Moradia irregular e laudos",
  tree: "Árvore com risco de queda",
  fire: "Incêndio",
  other: "Outros",
};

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
}

export function ProtocolsDashboard({ data, query }: ProtocolsDashboardProps) {
  const router = useRouter();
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
        <strong>{protocol.type}</strong>
      </span>,
      protocol.neighborhood,
      protocol.origin,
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
      protocol.deadlineUrgent ? (
        <strong className="protocol-deadline-urgent" key={`${protocol.id}-deadline`}>
          {formatDeadline(protocol.deadline)}
        </strong>
      ) : (
        formatDeadline(protocol.deadline)
      ),
    ],
  }));

  const firstItem = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const lastItem = Math.min(data.page * data.pageSize, data.total);

  return (
    <div className="protocols-page">
      <DashboardHeader
        action={
          <DashboardButton
            disabled
            title="A criação de protocolos depende da implementação das operações de escrita."
          >
            <DashboardIcon name="plus" size={18} />
            Novo protocolo
          </DashboardButton>
        }
        description="Desastres individuais · situações isoladas que envolvem um ou mais órgãos"
        title="Protocolos e laudos"
      />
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
            <DashboardButton
              disabled={data.page <= 1}
              onClick={() => navigate({ page: data.page - 1 })}
              variant="secondary"
            >
              Anterior
            </DashboardButton>
            <span>
              Página {data.page} de {data.totalPages}
            </span>
            <DashboardButton
              disabled={data.page >= data.totalPages}
              onClick={() => navigate({ page: data.page + 1 })}
              variant="secondary"
            >
              Próxima
            </DashboardButton>
          </div>
        </nav>
      </DashboardCard>
    </div>
  );
}
