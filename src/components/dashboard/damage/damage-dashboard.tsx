"use client";

import { useState } from "react";

import { damageEvents, damageSummaryMetrics } from "@/data/damage-demo";
import { DashboardHeader } from "../dashboard-header";
import { DashboardIcon } from "../icon";
import { SummaryMetrics } from "../summary-metrics";
import { DashboardButton, FormField } from "../ui";
import { AffectedAreasTable } from "./affected-areas-table";
import { DamageMapCard } from "./damage-map-card";

export function DamageDashboard() {
  const [selectedEventId, setSelectedEventId] = useState<string>(
    damageEvents[0].id,
  );
  const selectedEvent =
    damageEvents.find((event) => event.id === selectedEventId) ?? damageEvents[0];

  return (
    <div className="damage-page">
      <DashboardHeader
        description="Depois do desastre · dados históricos que ajudam a planejar a resposta a próximos eventos"
        showDefaultAction={false}
        title="Mapeamento de danos"
      />
      <div className="damage-event-toolbar">
        <FormField
          className="damage-event-field"
          id="damage-event"
          label="Evento"
        >
          <select
            className="form-control"
            id="damage-event"
            onChange={(event) => setSelectedEventId(event.target.value)}
            value={selectedEventId}
          >
            {damageEvents.map((damageEvent) => (
              <option key={damageEvent.id} value={damageEvent.id}>
                {damageEvent.label}
              </option>
            ))}
          </select>
        </FormField>
        <DashboardButton
          disabled
          title="Salvar no histórico estará disponível após a integração."
        >
          <DashboardIcon name="download" size={18} />
          Salvar no histórico
        </DashboardButton>
      </div>
      <p className="map-demo-notice">
        Demonstração visual para {selectedEvent.label}. Os indicadores e áreas
        não representam dados operacionais.
      </p>
      <SummaryMetrics metrics={damageSummaryMetrics} />
      <div className="damage-analysis-grid">
        <DamageMapCard />
        <AffectedAreasTable />
      </div>
    </div>
  );
}
