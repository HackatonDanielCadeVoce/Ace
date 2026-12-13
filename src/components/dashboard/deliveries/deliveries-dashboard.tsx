"use client";

import { useState } from "react";

import {
  deliveryTables,
  deliveryTabs,
  type DeliveryTabId,
} from "@/data/deliveries-demo";

import { DashboardHeader } from "../dashboard-header";
import { StockDashboard } from "../stock-dashboard";
import { DashboardButton, StatusBadge } from "../ui";
import { DeliveriesOverview } from "./deliveries-overview";
import { ResourceTable } from "./resource-table";

export function DeliveriesDashboard() {
  const [activeTab, setActiveTab] = useState<DeliveryTabId>("deliveries");
  const [showDeliveryForm, setShowDeliveryForm] = useState(false);
  const selectedTable = deliveryTables[activeTab];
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
        action={<StatusBadge variant="success">Depois</StatusBadge>}
        description="Distribuição de materiais e acompanhamento das entregas"
        title="Entregas de recursos"
      />
      <p className="map-demo-notice">
        As entregas registradas usam o banco e atualizam o estoque. Equipes,
        órgãos e fornecedores ainda apresentam dados demonstrativos.
      </p>
      <div aria-label="Seções de entregas" className="delivery-tabs" role="tablist">
        {deliveryTabs.map((tab) => {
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
        {activeTab === "deliveries" ? <>
          {tableAction}
          <StockDashboard deliveries showForm={showDeliveryForm} />
        </> : <ResourceTable
          headers={selectedTable.headers}
          labelledBy="delivery-table-title"
          rows={selectedTable.rows}
          title={selectedTable.title}
        />}
      </section>
      <DeliveriesOverview />
    </div>
  );
}
