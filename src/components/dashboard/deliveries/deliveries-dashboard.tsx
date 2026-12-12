"use client";

import { useState } from "react";

import {
  deliveryTables,
  deliveryTabs,
  type DeliveryTabId,
} from "@/data/deliveries-demo";

import { DashboardHeader } from "../dashboard-header";
import { DashboardIcon } from "../icon";
import { DashboardButton, StatusBadge } from "../ui";
import { DeliveriesOverview } from "./deliveries-overview";
import { ResourceTable } from "./resource-table";

export function DeliveriesDashboard() {
  const [activeTab, setActiveTab] = useState<DeliveryTabId>("deliveries");
  const selectedTable = deliveryTables[activeTab];
  const activeTabId = `delivery-tab-${activeTab}`;

  const tableAction =
    activeTab === "deliveries" ? (
      <DashboardButton
        disabled
        title="A criação de entregas será habilitada após a integração."
      >
        <DashboardIcon name="plus" size={18} />
        Nova entrega
      </DashboardButton>
    ) : undefined;

  return (
    <div className="deliveries-page">
      <DashboardHeader
        action={<StatusBadge variant="success">Depois</StatusBadge>}
        description="Depois do desastre · dados demonstrativos do vendaval de 08/12"
        title="Entregas de recursos"
      />
      <p className="map-demo-notice">
        Demonstração visual: equipes, estoque e entregas não representam dados
        operacionais nem estão conectados a fornecedores ou órgãos públicos.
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
        <ResourceTable
          action={tableAction}
          headers={selectedTable.headers}
          labelledBy="delivery-table-title"
          rows={selectedTable.rows}
          title={selectedTable.title}
        />
      </section>
      <DeliveriesOverview />
    </div>
  );
}
