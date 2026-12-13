"use client";

import { FormEvent, useCallback, useEffect, useId, useMemo, useState } from "react";

import { DashboardHeader } from "../dashboard-header";
import { StockDashboard } from "../stock-dashboard";
import { DashboardButton, FormField, StatusBadge } from "../ui";
import { DeliveriesOverview } from "./deliveries-overview";
import { ResourceTable } from "./resource-table";
import { RemessasPanel } from "./remessas-panel";

type DeliveryTabId = "deliveries" | "teams" | "agencies" | "suppliers";

interface TeamRow {
  id: string;
  name: string;
  description?: string | null;
  active: boolean;
}

interface OrganizationRow {
  id: string;
  name: string;
  sigla?: string | null;
  type?: string;
  contact?: string | null;
  linkedProtocolsCount?: number;
}

interface SupplierRow {
  id: string;
  name: string;
  document?: string | null;
  contact?: string | null;
  active: boolean;
}

interface ResourceData {
  simulated: boolean;
  teams: TeamRow[];
  organizations: OrganizationRow[];
  suppliers: SupplierRow[];
}

const tabs: { id: DeliveryTabId; label: string }[] = [
  { id: "deliveries", label: "Entregas" },
  { id: "teams", label: "Equipes" },
  { id: "agencies", label: "Órgãos envolvidos" },
  { id: "suppliers", label: "Fornecedores" },
];

const emptyData: ResourceData = {
  simulated: false,
  teams: [],
  organizations: [],
  suppliers: [],
};

const AGENCY_TYPES = [
  { value: "defesa_civil", label: "Defesa Civil" },
  { value: "secretaria", label: "Secretaria municipal" },
  { value: "assistencia_social", label: "Assistência social" },
  { value: "infraestrutura", label: "Obras e infraestrutura" },
  { value: "saude", label: "Saúde" },
  { value: "seguranca", label: "Segurança / Bombeiros" },
  { value: "outro", label: "Outro órgão" },
] as const;

export interface ShelterSupplyContext {
  shelterName: string;
  occupied?: string;
  capacity?: string;
  overflow?: string;
  supplies?: string;
}

export function DeliveriesDashboard({
  initialDeliveryTarget,
  shelterSupplyContext,
}: {
  initialDeliveryTarget?: string;
  shelterSupplyContext?: ShelterSupplyContext;
}) {
  const [activeTab, setActiveTab] = useState<DeliveryTabId>("deliveries");
  const [showDeliveryForm, setShowDeliveryForm] = useState(
    Boolean(initialDeliveryTarget || shelterSupplyContext),
  );
  const [showCreateForm, setShowCreateForm] = useState<
    "team" | "organization" | "supplier" | null
  >(null);

  useEffect(() => {
    if (initialDeliveryTarget || shelterSupplyContext) {
      setActiveTab("deliveries");
      setShowDeliveryForm(true);
    }
  }, [initialDeliveryTarget, shelterSupplyContext]);
  const [data, setData] = useState<ResourceData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Campos de Equipe
  const teamNameId = useId();
  const teamDescId = useId();
  const [teamName, setTeamName] = useState("");
  const [teamDesc, setTeamDesc] = useState("");

  // Campos de Órgão
  const orgNameId = useId();
  const orgSiglaId = useId();
  const orgTypeId = useId();
  const orgContactId = useId();
  const [orgName, setOrgName] = useState("");
  const [orgSigla, setOrgSigla] = useState("");
  const [orgType, setOrgType] = useState("secretaria");
  const [orgContact, setOrgContact] = useState("");

  // Campos de Fornecedor
  const supNameId = useId();
  const supDocId = useId();
  const supContactId = useId();
  const [supName, setSupName] = useState("");
  const [supDoc, setSupDoc] = useState("");
  const [supContact, setSupContact] = useState("");

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/entregas", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Não foi possível carregar os recursos.");
      }
      setData({ ...emptyData, ...result });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível carregar os recursos.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const mutateAux = useCallback(
    async (
      action: string,
      payload: Record<string, unknown>,
      successMsg: string,
    ): Promise<boolean> => {
      setSaving(true);
      setError("");
      setNotice("");
      try {
        const res = await fetch("/api/entregas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...payload }),
        });
        const body = (await res.json()) as { error?: string };
        if (!res.ok) {
          throw new Error(body.error ?? "Não foi possível salvar o cadastro.");
        }
        setNotice(successMsg);
        await loadResources();
        return true;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível salvar o cadastro.",
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [loadResources],
  );

  async function handleTeamCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await mutateAux(
      "team.create",
      { name: teamName, description: teamDesc },
      `Equipe "${teamName.trim()}" cadastrada.`,
    );
    if (ok) {
      setTeamName("");
      setTeamDesc("");
      setShowCreateForm(null);
    }
  }

  async function handleOrganizationCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await mutateAux(
      "organization.create",
      {
        name: orgName,
        sigla: orgSigla,
        type: orgType,
        contact: orgContact,
      },
      `Órgão "${orgName.trim()}" cadastrado.`,
    );
    if (ok) {
      setOrgName("");
      setOrgSigla("");
      setOrgContact("");
      setShowCreateForm(null);
    }
  }

  async function handleSupplierCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await mutateAux(
      "supplier.create",
      { name: supName, document: supDoc, contact: supContact },
      `Fornecedor "${supName.trim()}" cadastrado.`,
    );
    if (ok) {
      setSupName("");
      setSupDoc("");
      setSupContact("");
      setShowCreateForm(null);
    }
  }

  const selectedTable = useMemo(() => {
    if (activeTab === "teams") {
      return {
        title: "Equipes do órgão",
        headers: ["Equipe", "Descrição", "Situação", "Ação"],
        actionLabel: "Nova equipe",
        formKey: "team" as const,
        rows: data.teams.map((team) => ({
          id: team.id,
          cells: [
            <strong key={`${team.id}-n`}>{team.name}</strong>,
            team.description ?? "—",
            <StatusBadge
              key={`${team.id}-s`}
              variant={team.active ? "success" : "neutral"}
            >
              {team.active ? "Ativa" : "Inativa"}
            </StatusBadge>,
            <DashboardButton
              disabled={saving || data.simulated}
              key={`${team.id}-act`}
              onClick={() =>
                void mutateAux(
                  "team.toggle",
                  { teamId: team.id },
                  `Situação da equipe "${team.name}" atualizada.`,
                )
              }
              variant="secondary"
            >
              {team.active ? "Desativar" : "Ativar"}
            </DashboardButton>,
          ],
        })),
      };
    }
    if (activeTab === "agencies") {
      return {
        title: "Órgãos envolvidos",
        headers: ["Órgão", "Sigla", "Tipo", "Contato", "Protocolos"],
        actionLabel: "Novo órgão",
        formKey: "organization" as const,
        rows: data.organizations.map((org) => ({
          id: org.id,
          cells: [
            <strong key={`${org.id}-n`}>{org.name}</strong>,
            org.sigla ?? "—",
            org.type ?? "—",
            org.contact ?? "—",
            String(org.linkedProtocolsCount ?? 0),
          ],
        })),
      };
    }
    return {
      title: "Fornecedores cadastrados",
      headers: ["Fornecedor", "Documento", "Contato", "Situação", "Ação"],
      actionLabel: "Novo fornecedor",
      formKey: "supplier" as const,
      rows: data.suppliers.map((sup) => ({
        id: sup.id,
        cells: [
          <strong key={`${sup.id}-n`}>{sup.name}</strong>,
          sup.document ?? "—",
          sup.contact ?? "—",
          <StatusBadge
            key={`${sup.id}-s`}
            variant={sup.active !== false ? "success" : "neutral"}
          >
            {sup.active !== false ? "Ativo" : "Inativo"}
          </StatusBadge>,
          <DashboardButton
            disabled={saving || data.simulated}
            key={`${sup.id}-act`}
            onClick={() =>
              void mutateAux(
                "supplier.toggle",
                { supplierId: sup.id },
                `Situação do fornecedor "${sup.name}" atualizada.`,
              )
            }
            variant="secondary"
          >
            {sup.active !== false ? "Desativar" : "Ativar"}
          </DashboardButton>,
        ],
      })),
    };
  }, [activeTab, data, mutateAux, saving]);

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
        description="Distribuição de materiais e cadastro de equipes, órgãos e fornecedores"
        title="Entregas de recursos"
      />
      {error && (
        <p className="stock-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="stock-success" role="status">
          {notice}
        </p>
      )}
      {shelterSupplyContext && (
        <section
          aria-label="Solicitação de reforço logístico para abrigo"
          className="shelters-alert-banner"
          role="status"
        >
          <div className="shelters-alert-banner-header">
            <div>
              <strong>
                Reforço solicitado pelo abrigo {shelterSupplyContext.shelterName}
                {shelterSupplyContext.occupied && shelterSupplyContext.capacity
                  ? ` (${shelterSupplyContext.occupied}/${shelterSupplyContext.capacity} pessoas${
                      shelterSupplyContext.overflow
                        ? ` · Excedente +${shelterSupplyContext.overflow}`
                        : ""
                    })`
                  : ""}
              </strong>
              {shelterSupplyContext.supplies && (
                <p>
                  Insumos sugeridos pela ocupação atual:{" "}
                  <strong>{shelterSupplyContext.supplies}</strong>.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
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
              onClick={() => {
                setActiveTab(tab.id);
                setShowCreateForm(null);
              }}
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
          <div className="deliveries-aux-panel">
            {showCreateForm === "team" && activeTab === "teams" && (
              <form className="dashboard-card aux-form-card" onSubmit={handleTeamCreate}>
                <h2>Cadastrar equipe</h2>
                <div className="stock-form">
                  <FormField id={teamNameId} label="Nome da equipe">
                    <input
                      autoFocus
                      className="form-control"
                      id={teamNameId}
                      maxLength={120}
                      minLength={2}
                      name="teamName"
                      onChange={(e) => setTeamName(e.currentTarget.value)}
                      placeholder="Ex.: Equipe Campo Bravo"
                      required
                      type="text"
                      value={teamName}
                    />
                  </FormField>
                  <FormField id={teamDescId} label="Descrição (opcional)">
                    <input
                      className="form-control"
                      id={teamDescId}
                      maxLength={300}
                      name="teamDesc"
                      onChange={(e) => setTeamDesc(e.currentTarget.value)}
                      placeholder="Vistorias e entrega na zona norte"
                      type="text"
                      value={teamDesc}
                    />
                  </FormField>
                  <div className="nexus-modal-actions">
                    <DashboardButton
                      onClick={() => setShowCreateForm(null)}
                      variant="secondary"
                    >
                      Cancelar
                    </DashboardButton>
                    <DashboardButton disabled={saving} type="submit">
                      {saving ? "Salvando..." : "Salvar equipe"}
                    </DashboardButton>
                  </div>
                </div>
              </form>
            )}

            {showCreateForm === "organization" && activeTab === "agencies" && (
              <form
                className="dashboard-card aux-form-card"
                onSubmit={handleOrganizationCreate}
              >
                <h2>Cadastrar órgão envolvido</h2>
                <div className="stock-form">
                  <FormField id={orgNameId} label="Nome do órgão">
                    <input
                      autoFocus
                      className="form-control"
                      id={orgNameId}
                      maxLength={160}
                      minLength={2}
                      name="orgName"
                      onChange={(e) => setOrgName(e.currentTarget.value)}
                      placeholder="Ex.: Secretaria de Assistência Social"
                      required
                      type="text"
                      value={orgName}
                    />
                  </FormField>
                  <FormField id={orgSiglaId} label="Sigla (opcional)">
                    <input
                      className="form-control"
                      id={orgSiglaId}
                      maxLength={20}
                      name="orgSigla"
                      onChange={(e) => setOrgSigla(e.currentTarget.value)}
                      placeholder="Ex.: SAS"
                      type="text"
                      value={orgSigla}
                    />
                  </FormField>
                  <FormField id={orgTypeId} label="Tipo">
                    <select
                      className="form-control"
                      id={orgTypeId}
                      name="orgType"
                      onChange={(e) => setOrgType(e.currentTarget.value)}
                      required
                      value={orgType}
                    >
                      {AGENCY_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <FormField id={orgContactId} label="Contato (opcional)">
                    <input
                      className="form-control"
                      id={orgContactId}
                      maxLength={160}
                      name="orgContact"
                      onChange={(e) => setOrgContact(e.currentTarget.value)}
                      placeholder="(53) 3309-0000"
                      type="text"
                      value={orgContact}
                    />
                  </FormField>
                  <div className="nexus-modal-actions">
                    <DashboardButton
                      onClick={() => setShowCreateForm(null)}
                      variant="secondary"
                    >
                      Cancelar
                    </DashboardButton>
                    <DashboardButton disabled={saving} type="submit">
                      {saving ? "Salvando..." : "Salvar órgão"}
                    </DashboardButton>
                  </div>
                </div>
              </form>
            )}

            {showCreateForm === "supplier" && activeTab === "suppliers" && (
              <form
                className="dashboard-card aux-form-card"
                onSubmit={handleSupplierCreate}
              >
                <h2>Cadastrar fornecedor</h2>
                <div className="stock-form">
                  <FormField id={supNameId} label="Nome / razão social">
                    <input
                      autoFocus
                      className="form-control"
                      id={supNameId}
                      maxLength={160}
                      minLength={2}
                      name="supName"
                      onChange={(e) => setSupName(e.currentTarget.value)}
                      placeholder="Ex.: Madeireira Pelotense"
                      required
                      type="text"
                      value={supName}
                    />
                  </FormField>
                  <FormField id={supDocId} label="CNPJ / documento (opcional)">
                    <input
                      className="form-control"
                      id={supDocId}
                      maxLength={40}
                      name="supDoc"
                      onChange={(e) => setSupDoc(e.currentTarget.value)}
                      placeholder="00.000.000/0001-00"
                      type="text"
                      value={supDoc}
                    />
                  </FormField>
                  <FormField id={supContactId} label="Contato (opcional)">
                    <input
                      className="form-control"
                      id={supContactId}
                      maxLength={160}
                      name="supContact"
                      onChange={(e) => setSupContact(e.currentTarget.value)}
                      placeholder="(53) 3222-0000"
                      type="text"
                      value={supContact}
                    />
                  </FormField>
                  <div className="nexus-modal-actions">
                    <DashboardButton
                      onClick={() => setShowCreateForm(null)}
                      variant="secondary"
                    >
                      Cancelar
                    </DashboardButton>
                    <DashboardButton disabled={saving} type="submit">
                      {saving ? "Salvando..." : "Salvar fornecedor"}
                    </DashboardButton>
                  </div>
                </div>
              </form>
            )}

            <ResourceTable
              action={
                <DashboardButton
                  disabled={data.simulated}
                  onClick={() =>
                    setShowCreateForm(
                      showCreateForm === selectedTable.formKey
                        ? null
                        : selectedTable.formKey,
                    )
                  }
                >
                  {showCreateForm === selectedTable.formKey
                    ? "Fechar formulário"
                    : selectedTable.actionLabel}
                </DashboardButton>
              }
              headers={selectedTable.headers}
              labelledBy="delivery-resource-table-title"
              rows={selectedTable.rows}
              title={selectedTable.title}
            />
          </div>
        )}
      </section>
      {!loading && (
        <DeliveriesOverview
          organizations={data.organizations}
          suppliers={data.suppliers}
          teams={data.teams}
        />
      )}
    </div>
  );
}
