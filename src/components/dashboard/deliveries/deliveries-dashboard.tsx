"use client";

import { useEffect, useMemo, useState } from "react";

import { DashboardHeader } from "../dashboard-header";
import { StockDashboard } from "../stock-dashboard";
import { DashboardButton, StatusBadge } from "../ui";
import { DeliveriesOverview } from "./deliveries-overview";
import { ResourceTable } from "./resource-table";
import { RemessasPanel } from "./remessas-panel";

type DeliveryTabId = "deliveries" | "agencies" | "suppliers";

interface ResourceData {
  simulated: boolean;
  organizations: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
}

const tabs: { id: DeliveryTabId; label: string }[] = [
  { id: "deliveries", label: "Entregas" },
  { id: "agencies", label: "Órgãos envolvidos" },
  { id: "suppliers", label: "Fornecedores" },
];

const emptyData: ResourceData = {
  simulated: false,
  organizations: [],
  suppliers: [],
};

export function DeliveriesDashboard({
  initialDeliveryTarget,
}: {
  initialDeliveryTarget?: string;
}) {
  const [activeTab, setActiveTab] = useState<DeliveryTabId>("deliveries");
  const [showDeliveryForm, setShowDeliveryForm] = useState(
    Boolean(initialDeliveryTarget),
  );

  useEffect(() => {
    if (initialDeliveryTarget) {
      setActiveTab("deliveries");
      setShowDeliveryForm(true);
    }
  }, [initialDeliveryTarget]);
  const [data, setData] = useState<ResourceData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadResources() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/entregas", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "Não foi possível carregar os recursos.");
        }
        if (active) setData({ ...emptyData, ...result });
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Não foi possível carregar os recursos.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadResources();
    return () => {
      active = false;
    };
  }, []);

  const selectedTable = useMemo(() => {
    if (activeTab === "agencies") {
      return {
        title: "Órgãos envolvidos",
        headers: ["Órgão"],
        rows: data.organizations.map((organization) => ({
          id: organization.id,
          cells: [organization.name],
        })),
      };
    }
    return {
      title: "Fornecedores ativos",
      headers: ["Fornecedor"],
      rows: data.suppliers.map((supplier) => ({
        id: supplier.id,
        cells: [supplier.name],
      })),
    };
  }, [activeTab, data]);
  const activeTabId = `delivery-tab-${activeTab}`;

  const tableAction =
    activeTab === "deliveries" ? (
      <DashboardButton
        onClick={() => setShowDeliveryForm(!showDeliveryForm)}
        aria-expanded={showDeliveryForm}
      >
        {showDeliveryForm ? "Fechar formulário" : "Nova entrega"}
      </DashboardButton>
    ) : undefined;

  return (
    <div className="deliveries-page">
      <DashboardHeader
        action={<StatusBadge variant="success">Integrado</StatusBadge>}
        description="Distribuição de materiais e acompanhamento das entregas"
        title="Entregas de recursos"
      />
      {error && <p className="stock-error" role="alert">{error}</p>}
      {data.simulated && (
        <p className="map-demo-notice">
          A sessão de simulação não carrega dados de entregas ou recursos.
        </p>
      )}
      <div aria-label="Seções de entregas" className="delivery-tabs" role="tablist">
        {tabs.map((tab) => {
          const selected = tab.id === activeTab;
          return (
            <button
              aria-controls="delivery-tab-panel"
              aria-selected={selected}
              className={`delivery-tab ${selected ? "delivery-tab-active" : ""}`.trim()}
              id={`delivery-tab-${tab.id}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <section
        aria-labelledby={activeTabId}
        className="delivery-tab-panel"
        id="delivery-tab-panel"
        role="tabpanel"
      >
        {activeTab === "deliveries" ? (
          <>
            {tableAction}
            <StockDashboard
              deliveries
              initialFamilyOccurrenceValue={initialDeliveryTarget}
              showForm={showDeliveryForm}
            />
            <RemessasPanel />
          </>
        ) : loading ? (
          <p className="dashboard-feedback">Carregando recursos...</p>
        ) : (
          <ResourceTable
            headers={selectedTable.headers}
            labelledBy="delivery-resource-table-title"
            rows={selectedTable.rows}
            title={selectedTable.title}
          />
        )}
      </section>
      {!loading && (
        <DeliveriesOverview
          organizations={data.organizations}
          suppliers={data.suppliers}
        />
      )}
    </div>
  );
}
