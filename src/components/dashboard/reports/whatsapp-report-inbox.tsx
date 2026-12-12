"use client";

import { useState } from "react";

import {
  type ReportFilter,
  whatsappReportsDemo,
} from "@/data/whatsapp-reports-demo";

import { DashboardHeader } from "../dashboard-header";
import { DashboardIcon } from "../icon";
import { DashboardButton } from "../ui";
import { ReportFilterBar } from "./report-filter-bar";
import { WhatsAppReportDetails } from "./whatsapp-report-details";
import { WhatsAppReportTable } from "./whatsapp-report-table";

function matchesFilter(filter: ReportFilter, report: (typeof whatsappReportsDemo)[number]) {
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

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function WhatsAppReportInbox() {
  const [activeFilter, setActiveFilter] = useState<ReportFilter>("natural");
  const [selectedId, setSelectedId] = useState("W-1287");
  const filteredReports = whatsappReportsDemo.filter((report) =>
    matchesFilter(activeFilter, report),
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
    link.download = `relatos-whatsapp-${activeFilter}-demonstracao.csv`;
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
        description="Durante e depois do desastre · exemplos demonstrativos, sem dados operacionais"
        title="Relatos do WhatsApp"
      />
      <ReportFilterBar
        activeFilter={activeFilter}
        onChange={setActiveFilter}
      />
      <p className="report-demo-notice">
        Exemplos fictícios para demonstração. Os contadores representam o mockup,
        não relatos recebidos, e nenhum dado vem do WhatsApp ou do CadÚnico.
      </p>
      <div className="whatsapp-reports-grid">
        <WhatsAppReportTable
          activeFilter={activeFilter}
          onSelect={setSelectedId}
          reports={filteredReports}
          selectedId={selectedReport?.id}
        />
        <WhatsAppReportDetails report={selectedReport} />
      </div>
    </div>
  );
}
