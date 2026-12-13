"use client";

import { useMemo, useState } from "react";

import {
  type ReportFilter,
  type WhatsAppReport,
  whatsappReportsDemo,
} from "@/data/whatsapp-reports-demo";

import { DashboardHeader } from "../dashboard-header";
import { DashboardIcon } from "../icon";
import { DashboardButton } from "../ui";
import { ReportFilterBar } from "./report-filter-bar";
import { WhatsAppReportDetails } from "./whatsapp-report-details";
import { WhatsAppReportTable } from "./whatsapp-report-table";

function matchesFilter(filter: ReportFilter, report: WhatsAppReport) {
  switch (filter) {
    case "all":
      return true;
    case "natural":
      return report.category === "natural";
    case "individual":
      return report.category === "individual";
    case "untriaged":
      return report.status === "Sem triagem";
    case "vulnerable":
      return report.vulnerabilities.length > 0;
  }
}

function computeCounts(reports: readonly WhatsAppReport[]): Record<ReportFilter, number> {
  return {
    all: reports.length,
    natural: reports.filter((r) => r.category === "natural").length,
    individual: reports.filter((r) => r.category === "individual").length,
    untriaged: reports.filter((r) => r.status === "Sem triagem").length,
    vulnerable: reports.filter((r) => r.vulnerabilities.length > 0).length,
  };
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function WhatsAppReportInbox({
  initialReports = whatsappReportsDemo,
  simulated = true,
  canManageDeliveries = false,
  canManageProtocols = false,
}: {
  initialReports?: WhatsAppReport[];
  simulated?: boolean;
  canManageDeliveries?: boolean;
  canManageProtocols?: boolean;
}) {
  const [activeFilter, setActiveFilter] = useState<ReportFilter>(
    simulated ? "natural" : "all",
  );
  const [selectedId, setSelectedId] = useState(initialReports[0]?.id ?? "");
  const counts = useMemo(() => computeCounts(initialReports), [initialReports]);
  const filteredReports = useMemo(
    () => initialReports.filter((report) => matchesFilter(activeFilter, report)),
    [activeFilter, initialReports],
  );
  const selectedReport =
    filteredReports.find((report) => report.id === selectedId) ?? filteredReports[0];

  function exportReports() {
    const header = ["Recebido", "Responsável", "Perda", "Bairro", "Vulnerabilidade", "Situação"];
    const rows = filteredReports.map((report) => [
      report.receivedAt,
      report.person,
      report.loss,
      report.neighborhood,
      report.vulnerabilities.join(", ") || "Nenhuma",
      report.status,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(csvCell).join(";"))
      .join("\r\n");
    const file = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = `relatos-whatsapp-${activeFilter}${simulated ? "-demonstracao" : ""}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="whatsapp-reports-page">
      <DashboardHeader
        action={
          <DashboardButton onClick={exportReports} variant="secondary">
            <DashboardIcon name="download" size={19} />
            Exportar
          </DashboardButton>
        }
        description={
          simulated
            ? "Durante e depois do desastre · exemplos demonstrativos, sem dados operacionais"
            : "Durante e depois do desastre · ocorrências registradas e ingestão via chatbot WhatsApp"
        }
        title="Relatos do WhatsApp"
      />
      <ReportFilterBar
        activeFilter={activeFilter}
        counts={counts}
        onChange={setActiveFilter}
      />
      <p className="report-demo-notice">
        {simulated
          ? "Exemplos fictícios para demonstração. Os contadores representam o mockup, não relatos recebidos, e nenhum dado vem do WhatsApp ou do CadÚnico."
          : initialReports.length === 0
            ? "Conectado ao PostgreSQL. Nenhum relato foi ingerido via POST /api/interno/relatos-whatsapp ou recebido pelo app até o momento."
            : "Dados reais consultados no PostgreSQL com CPF e telefone mascarados por padrão (LGPD)."}
      </p>
      <div className="whatsapp-reports-grid">
        <WhatsAppReportTable
          activeFilter={activeFilter}
          onSelect={setSelectedId}
          reports={filteredReports}
          selectedId={selectedReport?.id}
          simulated={simulated}
        />
        <WhatsAppReportDetails
          canManageDeliveries={canManageDeliveries}
          canManageProtocols={canManageProtocols}
          key={selectedReport?.id ?? "empty"}
          report={selectedReport}
          simulated={simulated}
        />
      </div>
    </div>
  );
}
