"use client";

import { useMemo, useState } from "react";

import type {
  EngineSimulationResult,
  SgbSectorItemDto,
} from "@/lib/engine-client";
import type { PublicMapData } from "@/lib/public-map";

type HotspotSort = "priority" | "recurrence" | "vulnerability" | "people";

interface SectorSidebarProps {
  sgbItems: SgbSectorItemDto[];
  simulation: EngineSimulationResult;
  publicData: PublicMapData;
  selectedSectorId: string;
  activeTab: "ranking" | "dossier";
  onTabChange: (tab: "ranking" | "dossier") => void;
  onSelectSector: (sectorId: string) => void;
}

function fmtInt(n: number | null | undefined): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Math.round(Number(n)).toLocaleString("pt-BR");
}

function fmtDec(n: number | null | undefined, d = 2): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("pt-BR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

export function SectorSidebar({
  sgbItems,
  simulation,
  publicData,
  selectedSectorId,
  activeTab,
  onTabChange,
  onSelectSector,
}: SectorSidebarProps) {
  const [sortBy, setSortBy] = useState<HotspotSort>("priority");

  const contractById = useMemo(() => {
    const map = new Map<string, EngineSimulationResult["sectors"][number]>();
    for (const c of simulation.sectors) {
      map.set(c.territory_id, c);
    }
    return map;
  }, [simulation.sectors]);

  const sortedItems = useMemo(() => {
    const list = sgbItems.map((s) => ({ s, c: contractById.get(s.id) }));
    if (sortBy === "priority") {
      list.sort(
        (a, b) =>
          (b.c?.impact.priority_score ?? 0) - (a.c?.impact.priority_score ?? 0),
      );
    } else if (sortBy === "recurrence") {
      list.sort((a, b) => b.s.recurrence_score - a.s.recurrence_score);
    } else if (sortBy === "vulnerability") {
      list.sort(
        (a, b) =>
          (b.c?.vulnerability.social_index ?? 0) -
          (a.c?.vulnerability.social_index ?? 0),
      );
    } else {
      list.sort((a, b) => b.s.people_estimated - a.s.people_estimated);
    }
    return list;
  }, [sgbItems, contractById, sortBy]);

  const selectedItem =
    sgbItems.find((x) => x.id === selectedSectorId) ?? sgbItems[0];
  const selectedContract = selectedItem
    ? contractById.get(selectedItem.id)
    : undefined;

  const g = simulation.mobility_graph;
  const uniqueBlocked = useMemo(
    () => Array.from(new Set((g.blocked_edges || []).map((e) => e.name))),
    [g.blocked_edges],
  );
  const blockedPreview =
    uniqueBlocked.slice(0, 8).join(" • ") +
    (uniqueBlocked.length > 8 ? ` (+${uniqueBlocked.length - 8} vias)` : "");

  return (
    <aside className="nexo-side-column">
      {/* Card 1: Isolamento Viário (Grafo NetworkX 10x) */}
      <section className="dashboard-card nexo-side-card">
        <div className="nexo-panel-header">
          <div>
            <h2 className="nexo-panel-title">Isolamento Viário (Grafo)</h2>
            <p className="nexo-panel-subtitle">
              Comunidades sem acesso livre ao Hub
            </p>
          </div>
          <span className="nexo-badge nexo-badge-sim">NetworkX</span>
        </div>

        <div className="nexo-iso-chips">
          {g.isolated_communities.length > 0 ? (
            g.isolated_communities.map((comm) => (
              <span className="nexo-iso-chip" key={comm.id ?? comm.name}>
                ⚠ {comm.name}
              </span>
            ))
          ) : (
            <span className="nexo-iso-chip-ok">
              ✓ Todas as áreas conectadas ao Hub
            </span>
          )}
        </div>

        <p className="nexo-blocked-summary">
          <strong>
            Malha ({g.node_count} nós · {g.edge_count} arestas) — Trechos
            bloqueados ({g.blocked_edges.length}):
          </strong>{" "}
          {blockedPreview || "Nenhum"}
        </p>
      </section>

      {/* Card 2: Abas Setores Críticos (11) | Dossiê do Setor */}
      <section className="dashboard-card nexo-side-card">
        <div className="nexo-panel-header">
          <div className="nexo-mini-tabs" role="tablist">
            <button
              aria-selected={activeTab === "ranking"}
              className={`nexo-mini-tab ${activeTab === "ranking" ? "active" : ""}`}
              onClick={() => onTabChange("ranking")}
              role="tab"
              type="button"
            >
              Setores Críticos ({sgbItems.length})
            </button>
            <button
              aria-selected={activeTab === "dossier"}
              className={`nexo-mini-tab ${activeTab === "dossier" ? "active" : ""}`}
              onClick={() => onTabChange("dossier")}
              role="tab"
              type="button"
            >
              Dossiê do Setor
            </button>
          </div>

          {activeTab === "ranking" && (
            <select
              aria-label="Ordenar setores críticos"
              className="nexo-select-sm"
              onChange={(e) => setSortBy(e.currentTarget.value as HotspotSort)}
              value={sortBy}
            >
              <option value="priority">Prioridade</option>
              <option value="recurrence">Recorrência</option>
              <option value="vulnerability">Vulnerab. V_i</option>
              <option value="people">População</option>
            </select>
          )}
        </div>

        {activeTab === "ranking" ? (
          <div className="nexo-hotspot-list">
            {sortedItems.map(({ s, c }) => {
              const prio = c?.impact.priority ?? "low";
              const isSelected = s.id === selectedSectorId;
              return (
                <button
                  className={`nexo-hotspot-item ${s.risk_level === "Muito alto" ? "risk-muito-alto" : ""} ${isSelected ? "selected" : ""}`}
                  key={s.id}
                  onClick={() => onSelectSector(s.id)}
                  type="button"
                >
                  <div className="nexo-hotspot-top">
                    <span className="nexo-hotspot-name">{s.short_name}</span>
                    <span className={`nexo-prio-pill st-${prio}`}>{prio}</span>
                  </div>
                  <div className="nexo-hotspot-meta">
                    <span>
                      F_i:{" "}
                      <strong>
                        {c
                          ? `${Math.round(c.hazard.scenario_inundation_frequency * 100)}%`
                          : "—"}
                      </strong>{" "}
                      • V_i:{" "}
                      <strong>
                        {c ? fmtDec(c.vulnerability.social_index, 2) : "—"}
                      </strong>
                      {c?.impact.is_isolated ? " · Isolado" : ""}
                    </span>
                    <span>
                      <strong>{fmtInt(s.people_estimated)}</strong> pess.
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : selectedItem ? (
          <div className="nexo-dossier">
            <div className="nexo-panel-header">
              <div>
                <strong className="nexo-dossier-title">
                  {selectedItem.short_name}
                </strong>
                <p className="nexo-panel-subtitle">
                  {selectedItem.system} • {selectedItem.recurrence_label}
                </p>
              </div>
              <span
                className={`nexo-badge ${selectedItem.risk_level === "Muito alto" ? "nexo-badge-critical" : "nexo-badge-high"}`}
              >
                {selectedItem.risk_level}
              </span>
            </div>

            <div className="nexo-insp-metrics">
              <div className="nexo-insp-stat">
                <span>Frequência F_i</span>
                <strong>
                  {selectedContract?.monte_carlo
                    ? `${Math.round(selectedContract.monte_carlo.scenario_inundation_frequency * 100)}%`
                    : selectedContract
                      ? `${Math.round(selectedContract.hazard.scenario_inundation_frequency * 100)}%`
                      : "—"}
                </strong>
              </div>
              <div className="nexo-insp-stat">
                <span>Exposição p10/p50/p90</span>
                <strong>
                  {selectedContract?.monte_carlo
                    ? `${fmtInt(selectedContract.monte_carlo.exposed_p10)} / ${fmtInt(selectedContract.monte_carlo.exposed_p50)} / ${fmtInt(selectedContract.monte_carlo.exposed_p90)}`
                    : fmtInt(selectedContract?.exposure.population)}
                </strong>
              </div>
              <div className="nexo-insp-stat">
                <span>Vulnerabilidade V_i</span>
                <strong>
                  {selectedContract
                    ? fmtDec(selectedContract.vulnerability.social_index, 3)
                    : "—"}
                </strong>
              </div>
              <div className="nexo-insp-stat">
                <span>População SGB</span>
                <strong>
                  {fmtInt(selectedItem.people_estimated)} (
                  {fmtInt(selectedItem.dwellings)} dom.)
                </strong>
              </div>
            </div>

            <p className="nexo-insp-desc">{selectedItem.description}</p>
          </div>
        ) : null}
      </section>

      {/* Card 3: Resumo compacto das views públicas oficiais do PostgreSQL */}
      <section className="dashboard-card nexo-side-card nexo-public-summary">
        <div className="nexo-panel-header">
          <div>
            <h2 className="nexo-panel-title">Projeções Oficiais (PostgreSQL)</h2>
            <p className="nexo-panel-subtitle">Views publico.* vigentes</p>
          </div>
          <span className="nexo-badge nexo-badge-real">Oficial</span>
        </div>
        <div className="nexo-public-counts">
          <div>
            <strong>{publicData.areas.length}</strong>
            <span>Áreas vigentes</span>
          </div>
          <div>
            <strong>{publicData.shelters.length}</strong>
            <span>Abrigos abertos</span>
          </div>
          <div>
            <strong>{publicData.alerts.length}</strong>
            <span>Alertas ativos</span>
          </div>
        </div>
      </section>
    </aside>
  );
}
