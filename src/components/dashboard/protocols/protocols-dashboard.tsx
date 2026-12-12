"use client";

import Link from "next/link";
import { useState } from "react";

import {
  demoProtocols,
  protocolFilters,
  type ProtocolFilter,
  type ProtocolSort,
} from "@/data/protocols-demo";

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

export function ProtocolsDashboard() {
  const [activeFilter, setActiveFilter] = useState<ProtocolFilter>("all");
  const [sort, setSort] = useState<ProtocolSort>("deadline");
  const [selectedId, setSelectedId] = useState("PRT-2026-0412");
  const filter = protocolFilters.find(({ id }) => id === activeFilter)!;

  const filteredProtocols = demoProtocols.filter(
    (protocol) => activeFilter === "all" || protocol.category === activeFilter,
  );
  const visibleProtocols = [...filteredProtocols].sort((a, b) => {
    if (sort === "deadline") {
      if (a.id === selectedId) return -1;
      if (b.id === selectedId) return 1;
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return a.deadline.localeCompare(b.deadline);
    }

    if (sort === "recent") {
      return b.receivedAt.localeCompare(a.receivedAt);
    }

    return a.neighborhood.localeCompare(b.neighborhood, "pt-BR");
  });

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
            setSort(value);
          }
        }}
        value={sort}
      >
        <option value="deadline">Prazo mais próximo</option>
        <option value="recent">Mais recentes</option>
        <option value="neighborhood">Bairro A–Z</option>
      </select>
    </label>
  );

  const rows = visibleProtocols.map((protocol) => ({
    id: protocol.id,
    selected: selectedId === protocol.id,
    cells: [
      protocol.id === "PRT-2026-0412" ? (
        <Link
          className="protocol-reference-button"
          href={`/protocolos-laudos/${protocol.id}`}
          key={`${protocol.id}-reference`}
        >
          {protocol.id}
        </Link>
      ) : (
        <button
          aria-pressed={selectedId === protocol.id}
          className="protocol-reference-button"
          key={`${protocol.id}-reference`}
          onClick={() => setSelectedId(protocol.id)}
          type="button"
        >
          {protocol.id}
        </button>
      ),
      <span className="protocol-type-cell" key={`${protocol.id}-type`}>
        <DashboardIcon name={protocol.icon} size={20} />
        <span>
          <strong>{protocol.type}</strong>
          {protocol.subtitle && <span>{protocol.subtitle}</span>}
        </span>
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
          {protocol.deadlineLabel}
        </strong>
      ) : (
        protocol.deadlineLabel
      ),
    ],
  }));

  return (
    <div className="protocols-page">
      <DashboardHeader
        action={
          <DashboardButton
            disabled
            title="A criação de protocolos depende da integração com a API."
          >
            <DashboardIcon name="plus" size={18} />
            Novo protocolo
          </DashboardButton>
        }
        description="Desastres individuais · situações isoladas que envolvem um ou mais órgãos"
        title="Protocolos e laudos"
      />
      <p className="protocol-demo-notice">
        Demonstração visual: os totais refletem o mockup e os cinco protocolos
        listados são exemplos fictícios. Criar protocolos depende da integração
        com a API.
      </p>
      <FilterChipBar
        activeFilter={activeFilter}
        ariaLabel="Filtrar protocolos por categoria"
        filters={protocolFilters}
        onChange={setActiveFilter}
      />
      <DashboardCard
        className="protocols-table-card"
        labelledBy="protocols-table-title"
      >
        <DashboardSectionHeading
          action={tableAction}
          id="protocols-table-title"
          title={`${filter.count} protocolos abertos`}
        />
        <DashboardDataTable
          ariaLabel="Protocolos e prazos"
          className="protocols-table-scroll"
          headers={tableHeaders}
          minimumWidth={900}
          rows={rows}
        />
      </DashboardCard>
    </div>
  );
}
