"use client";

import Link from "next/link";
import { FormEvent, useCallback, useId, useMemo, useRef, useState } from "react";

import type {
  ShelterAdmissionDto,
  ShelterOperationItemDto,
  SheltersDashboardDataDto,
} from "@/lib/shelter-operations";

import { DashboardHeader } from "../dashboard-header";
import { DashboardIcon } from "../icon";
import { DashboardButton, FormField, StatusBadge } from "../ui";

type ShelterFilter = "all" | "open" | "alerts" | "closed";

function formatDateTimePtBr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function buildLogisticsHref(shelter: ShelterOperationItemDto): string {
  const params = new URLSearchParams();
  params.set("abrigo", shelter.name);
  if (shelter.operation) {
    params.set("ocupacao", String(shelter.operation.occupied));
    params.set("capacidade", String(shelter.operation.operationalCapacity));
    if (shelter.operation.overflow > 0) {
      params.set("excedente", String(shelter.operation.overflow));
    }
  }
  const summary = shelter.supplyNeeds
    .map((item) => `${item.quantity} ${item.unit} ${item.label}`)
    .join("; ");
  if (summary) {
    params.set("insumos", summary);
  }
  return `/entregas-recursos?${params.toString()}`;
}

export function SheltersDashboard({
  initialData,
}: {
  initialData: SheltersDashboardDataDto;
}) {
  const [data, setData] = useState<SheltersDashboardDataDto>(initialData);
  const [filter, setFilter] = useState<ShelterFilter>("all");
  const [selectedShelterId, setSelectedShelterId] = useState<string>(
    initialData.shelters.find((s) => s.operation !== null)?.id ??
      initialData.shelters[0]?.id ??
      "",
  );
  const [familySearch, setFamilySearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Dialog refs
  const openDialogRef = useRef<HTMLDialogElement>(null);
  const capacityDialogRef = useRef<HTMLDialogElement>(null);
  const closeDialogRef = useRef<HTMLDialogElement>(null);
  const checkInDialogRef = useRef<HTMLDialogElement>(null);

  // Target shelter for dialogs
  const [dialogShelter, setDialogShelter] =
    useState<ShelterOperationItemDto | null>(null);

  // Open operation form state
  const openTitleId = useId();
  const openEventId = useId();
  const openCapId = useId();
  const openReasonId = useId();
  const [openEvent, setOpenEvent] = useState(initialData.events[0]?.id ?? "");
  const [openCapacity, setOpenCapacity] = useState("100");
  const [openReason, setOpenReason] = useState(
    "Abertura emergencial de abrigo pela Defesa Civil",
  );

  // Capacity adjustment form state
  const capTitleId = useId();
  const capValueId = useId();
  const capReasonId = useId();
  const [newCapacity, setNewCapacity] = useState("100");
  const [capReason, setCapReason] = useState(
    "Ampliação emergencial de vagas operacionais",
  );

  // Close operation form state
  const closeTitleId = useId();
  const closeReasonId = useId();
  const [closeReason, setCloseReason] = useState(
    "Desmobilização após retorno seguro das famílias",
  );
  const [forceCheckout, setForceCheckout] = useState(false);

  // Check-in family form state
  const checkInTitleId = useId();
  const checkInRespId = useId();
  const checkInCpfId = useId();
  const checkInPhoneId = useId();
  const checkInCountId = useId();
  const checkInMembersId = useId();
  const checkInObsId = useId();
  const checkInReasonId = useId();
  const [respName, setRespName] = useState("");
  const [respCpf, setRespCpf] = useState("");
  const [respPhone, setRespPhone] = useState("");
  const [totalPeople, setTotalPeople] = useState("3");
  const [additionalNamesText, setAdditionalNamesText] = useState("");
  const [admissionObs, setAdmissionObs] = useState("");
  const [checkInReason, setCheckInReason] = useState(
    "Acolhimento emergencial de família desalojada",
  );

  const reload = useCallback(async () => {
    const res = await fetch("/api/interno/abrigos", { cache: "no-store" });
    const payload = (await res.json()) as SheltersDashboardDataDto & {
      error?: string;
    };
    if (!res.ok) {
      throw new Error(payload.error ?? "Não foi possível atualizar os abrigos.");
    }
    setData(payload);
  }, []);

  const filteredShelters = useMemo(() => {
    return data.shelters.filter((shelter) => {
      if (filter === "open") return shelter.operation !== null;
      if (filter === "alerts") {
        return (
          shelter.alertLevel === "critical" || shelter.alertLevel === "overflow"
        );
      }
      if (filter === "closed") return shelter.operation === null;
      return true;
    });
  }, [data.shelters, filter]);

  const selectedShelter =
    data.shelters.find((s) => s.id === selectedShelterId) ??
    filteredShelters[0] ??
    null;

  const alertShelters = useMemo(
    () =>
      data.shelters.filter(
        (s) => s.alertLevel === "overflow" || s.alertLevel === "critical",
      ),
    [data.shelters],
  );

  const filteredAdmissions = useMemo<ShelterAdmissionDto[]>(() => {
    if (!selectedShelter) return [];
    const q = familySearch.trim().toLowerCase();
    if (!q) return selectedShelter.admissions;
    return selectedShelter.admissions.filter((adm) => {
      if (adm.responsibleName.toLowerCase().includes(q)) return true;
      if (adm.observation?.toLowerCase().includes(q)) return true;
      return adm.people.some((p) => p.name.toLowerCase().includes(q));
    });
  }, [familySearch, selectedShelter]);

  async function postMutation(
    body: Record<string, unknown>,
    successMsg: string,
  ): Promise<boolean> {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/interno/abrigos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(payload.error ?? "Não foi possível concluir a operação.");
        return false;
      }
      await reload();
      setNotice(successMsg);
      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha de rede ao executar a operação no abrigo.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  function startOpenOperation(shelter: ShelterOperationItemDto) {
    setDialogShelter(shelter);
    setOpenEvent(data.events[0]?.id ?? "");
    setOpenCapacity(String(Math.max(10, shelter.registeredCapacity || 80)));
    setOpenReason(
      `Abertura operacional do abrigo ${shelter.name} para acolhimento emergencial`,
    );
    setError("");
    openDialogRef.current?.showModal();
  }

  function startAdjustCapacity(shelter: ShelterOperationItemDto) {
    if (!shelter.operation) return;
    setDialogShelter(shelter);
    setNewCapacity(String(shelter.operation.operationalCapacity));
    setCapReason(
      `Readequação de vagas operacionais no abrigo ${shelter.name}`,
    );
    setError("");
    capacityDialogRef.current?.showModal();
  }

  function startCloseOperation(shelter: ShelterOperationItemDto) {
    if (!shelter.operation) return;
    setDialogShelter(shelter);
    setForceCheckout(false);
    setCloseReason(
      `Encerramento da operação emergencial do abrigo ${shelter.name}`,
    );
    setError("");
    closeDialogRef.current?.showModal();
  }

  function startCheckIn(shelter: ShelterOperationItemDto) {
    if (!shelter.operation) return;
    setDialogShelter(shelter);
    setSelectedShelterId(shelter.id);
    setRespName("");
    setRespCpf("");
    setRespPhone("");
    setTotalPeople("3");
    setAdditionalNamesText("");
    setAdmissionObs("");
    setCheckInReason(
      shelter.alertLevel === "overflow" || shelter.alertLevel === "critical"
        ? `Acolhimento emergencial com justificativa de alta ocupação em ${shelter.name}`
        : `Acolhimento emergencial de família em ${shelter.name}`,
    );
    setError("");
    checkInDialogRef.current?.showModal();
  }

  async function handleOpenSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialogShelter) return;
    const ok = await postMutation(
      {
        action: "open_operation",
        shelterId: dialogShelter.id,
        eventId: openEvent || null,
        operationalCapacity: Number(openCapacity),
        reason: openReason.trim(),
      },
      `Abrigo "${dialogShelter.name}" aberto e publicado no mapa público (/comunidade).`,
    );
    if (ok) {
      setSelectedShelterId(dialogShelter.id);
      openDialogRef.current?.close();
    }
  }

  async function handleCapacitySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialogShelter?.operation) return;
    const ok = await postMutation(
      {
        action: "update_capacity",
        operationId: dialogShelter.operation.id,
        operationalCapacity: Number(newCapacity),
        reason: capReason.trim(),
      },
      `Capacidade operacional de "${dialogShelter.name}" atualizada para ${newCapacity} vagas.`,
    );
    if (ok) capacityDialogRef.current?.close();
  }

  async function handleCloseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialogShelter?.operation) return;
    const ok = await postMutation(
      {
        action: "close_operation",
        operationId: dialogShelter.operation.id,
        forceCheckout,
        reason: closeReason.trim(),
      },
      `Operação do abrigo "${dialogShelter.name}" encerrada.`,
    );
    if (ok) closeDialogRef.current?.close();
  }

  async function handleCheckInSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialogShelter?.operation) return;
    const additionalNames = additionalNamesText
      .split(/[\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    const ok = await postMutation(
      {
        action: "checkin_family",
        operationId: dialogShelter.operation.id,
        responsibleName: respName.trim(),
        cpf: respCpf.trim(),
        phone: respPhone.trim(),
        totalPeople: Number(totalPeople),
        additionalNames,
        observation: admissionObs.trim(),
        reason: checkInReason.trim(),
      },
      `Check-in familiar registrado em "${dialogShelter.name}". Ocupação atualizada em tempo real.`,
    );
    if (ok) checkInDialogRef.current?.close();
  }

  async function handleCheckOutFamily(
    shelter: ShelterOperationItemDto,
    admission: ShelterAdmissionDto,
  ) {
    const confirmed = window.confirm(
      `Registrar saída de toda a família de ${admission.responsibleName} (${admission.activePeopleCount} pessoa(s)) do abrigo ${shelter.name}?`,
    );
    if (!confirmed) return;
    await postMutation(
      {
        action: "checkout_family",
        admissionId: admission.id,
        reason: `Saída familiar de ${admission.responsibleName} registrada em ${shelter.name}`,
      },
      `Saída da família de ${admission.responsibleName} registrada.`,
    );
  }

  async function handleCheckOutPerson(
    shelter: ShelterOperationItemDto,
    personAdmissionId: string,
    personName: string,
  ) {
    const confirmed = window.confirm(
      `Registrar saída individual de ${personName} do abrigo ${shelter.name}?`,
    );
    if (!confirmed) return;
    await postMutation(
      {
        action: "checkout_person",
        personAdmissionId,
        reason: `Saída individual de ${personName} registrada em ${shelter.name}`,
      },
      `Saída individual de ${personName} registrada.`,
    );
  }

  const totalPct =
    data.summary.totalOperationalCapacity > 0
      ? Math.round(
          (data.summary.totalOccupied / data.summary.totalOperationalCapacity) *
            100,
        )
      : 0;

  return (
    <div className="shelters-page">
      <DashboardHeader
        action={
          <div className="shelters-header-actions">
            <Link
              className="dashboard-button dashboard-button-secondary"
              href="/cadastros?tipo=abrigos"
            >
              <DashboardIcon name="plus" size={18} />
              Cadastrar abrigo físico
            </Link>
            <Link
              className="dashboard-button dashboard-button-subtle"
              href="/comunidade#mapa"
            >
              Ver mapa público →
            </Link>
          </div>
        }
        description="Abertura e encerramento de operações de abrigo, check-in/check-out de famílias e alertas de lotação com ponte logística"
        title="Gestão de Abrigos"
      />

      {data.simulated && (
        <p className="map-demo-notice">
          Sessão de simulação ativa — a operação real de abrigos e publicação em{" "}
          <code>publico.abrigos</code> exigem conexão com o PostgreSQL.
        </p>
      )}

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

      {/* Faixa de indicadores operacionais */}
      <section aria-label="Resumo operacional dos abrigos" className="shelters-kpi-grid">
        <article className="dashboard-card shelters-kpi-card">
          <span className="shelters-kpi-label">Abrigos abertos</span>
          <strong>
            {data.summary.openShelters} / {data.summary.totalShelters}
          </strong>
          <small>Publicados em tempo real no /comunidade</small>
        </article>
        <article className="dashboard-card shelters-kpi-card">
          <span className="shelters-kpi-label">Pessoas acolhidas</span>
          <strong>
            {data.summary.totalOccupied} / {data.summary.totalOperationalCapacity}
          </strong>
          <small>{totalPct}% da capacidade operacional ocupada</small>
        </article>
        <article className="dashboard-card shelters-kpi-card">
          <span className="shelters-kpi-label">Famílias ativas</span>
          <strong>{data.summary.activeFamilies}</strong>
          <small>Com check-in ativo em operação aberta</small>
        </article>
        <article
          className={`dashboard-card shelters-kpi-card ${
            data.summary.criticalOrOverflowCount > 0 ? "is-alert" : ""
          }`.trim()}
        >
          <span className="shelters-kpi-label">Alertas de lotação</span>
          <strong>{data.summary.criticalOrOverflowCount}</strong>
          <small>
            {data.summary.totalOverflow > 0
              ? `${data.summary.totalOverflow} pessoa(s) em excedente`
              : "Abrigos com ≥85% ou acima da capacidade"}
          </small>
        </article>
      </section>

      {/* Banner de alerta operacional de lotação + ponte logística */}
      {alertShelters.length > 0 && (
        <section
          aria-label="Alertas críticos de lotação de abrigos"
          className="shelters-alert-banner"
          role="status"
        >
          <div className="shelters-alert-banner-header">
            <DashboardIcon name="alert-attention" size={22} />
            <div>
              <strong>
                {alertShelters.length} abrigo(s) com lotação crítica (≥85%) ou
                excedente
              </strong>
              <p>
                Avalie abertura de novos pontos, remanejamento de famílias e
                envio prioritário de colchões, cestas básicas e kits de higiene.
              </p>
            </div>
          </div>
          <ul className="shelters-alert-list">
            {alertShelters.map((shelter) => (
              <li key={shelter.id}>
                <div>
                  <strong>{shelter.name}</strong> ({shelter.neighborhood}) —{" "}
                  <span>
                    {shelter.operation?.occupied} /{" "}
                    {shelter.operation?.operationalCapacity} pessoas (
                    {shelter.operation?.occupancyPct}%
                    {shelter.operation && shelter.operation.overflow > 0
                      ? ` · Excedente +${shelter.operation.overflow}`
                      : ""}
                    )
                  </span>
                </div>
                <div className="shelters-alert-actions">
                  <Link
                    className="dashboard-button dashboard-button-secondary"
                    href={buildLogisticsHref(shelter)}
                  >
                    <DashboardIcon name="truck" size={16} />
                    Acionar reforço em Entregas
                  </Link>
                  <Link
                    className="dashboard-button dashboard-button-subtle"
                    href="/estoque"
                  >
                    Conferir estoque
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Filtros */}
      <div className="shelters-filter-bar" role="tablist" aria-label="Filtrar abrigos">
        {(
          [
            { id: "all", label: `Todos (${data.shelters.length})` },
            { id: "open", label: `Abertos (${data.summary.openShelters})` },
            {
              id: "alerts",
              label: `Lotação crítica / Excedente (${data.summary.criticalOrOverflowCount})`,
            },
            {
              id: "closed",
              label: `Disponíveis / Fechados (${data.shelters.length - data.summary.openShelters})`,
            },
          ] as const
        ).map((tab) => (
          <button
            aria-selected={filter === tab.id}
            className={`shelters-filter-pill ${filter === tab.id ? "is-active" : ""}`.trim()}
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            role="tab"
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Layout principal: lista de abrigos + painel de acolhimentos e insumos */}
      <div className="shelters-workspace-grid">
        <section aria-label="Lista de abrigos municipais" className="shelters-list-col">
          {filteredShelters.length === 0 ? (
            <div className="dashboard-card shelters-empty-card">
              <p>Nenhum abrigo encontrado para este filtro.</p>
            </div>
          ) : (
            filteredShelters.map((shelter) => {
              const op = shelter.operation;
              const isSelected = selectedShelter?.id === shelter.id;
              const barPct = op ? Math.min(100, op.occupancyPct) : 0;
              const badge =
                shelter.alertLevel === "overflow"
                  ? { label: `Excedente (+${op?.overflow ?? 0})`, variant: "danger" as const }
                  : shelter.alertLevel === "critical"
                    ? { label: `Lotação crítica (${op?.occupancyPct ?? 0}%)`, variant: "warning" as const }
                    : shelter.alertLevel === "normal"
                      ? { label: `Aberto (${op?.occupancyPct ?? 0}%)`, variant: "success" as const }
                      : { label: "Fechado (prontidão)", variant: "neutral" as const };

              return (
                <article
                  className={`dashboard-card shelter-card ${
                    isSelected ? "is-selected" : ""
                  } ${shelter.alertLevel === "overflow" ? "is-overflow" : ""}`.trim()}
                  key={shelter.id}
                  onClick={() => setSelectedShelterId(shelter.id)}
                >
                  <div className="shelter-card-top">
                    <div>
                      <h2>{shelter.name}</h2>
                      <p className="shelter-card-address">
                        {shelter.address} · {shelter.neighborhood}
                      </p>
                    </div>
                    <StatusBadge variant={badge.variant}>{badge.label}</StatusBadge>
                  </div>

                  {op ? (
                    <>
                      <div className="shelter-occupancy-row">
                        <span>
                          <strong>{op.occupied}</strong> acolhidos de{" "}
                          <strong>{op.operationalCapacity}</strong> vagas operacionais
                          {op.availableSpots > 0
                            ? ` (${op.availableSpots} livres)`
                            : " (sem vagas livres)"}
                        </span>
                        <span>{op.activeFamiliesCount} família(s)</span>
                      </div>
                      <div
                        aria-label={`Ocupação de ${op.occupancyPct}%`}
                        className="shelter-progress-track"
                      >
                        <div
                          className={`shelter-progress-fill is-${shelter.alertLevel}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <p className="shelter-meta-line">
                        {op.eventName ? `Evento: ${op.eventName} · ` : ""}
                        Aberto em {formatDateTimePtBr(op.openedAt)} · Cap. física:{" "}
                        {shelter.registeredCapacity}
                      </p>
                    </>
                  ) : (
                    <p className="shelter-meta-line">
                      Capacidade física cadastrada:{" "}
                      <strong>{shelter.registeredCapacity} pessoas</strong>
                      {shelter.publicContact ? ` · ${shelter.publicContact}` : ""}
                    </p>
                  )}

                  <div
                    className="shelter-card-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {op ? (
                      <>
                        <DashboardButton
                          disabled={!data.canManage || busy}
                          onClick={() => startCheckIn(shelter)}
                        >
                          <DashboardIcon name="plus" size={16} />
                          Check-in família
                        </DashboardButton>
                        <DashboardButton
                          disabled={!data.canManage || busy}
                          onClick={() => startAdjustCapacity(shelter)}
                          variant="secondary"
                        >
                          Ajustar vagas
                        </DashboardButton>
                        <Link
                          className="dashboard-button dashboard-button-secondary"
                          href={buildLogisticsHref(shelter)}
                        >
                          <DashboardIcon name="truck" size={16} />
                          Pedir insumos
                        </Link>
                        <DashboardButton
                          disabled={!data.canManage || busy}
                          onClick={() => startCloseOperation(shelter)}
                          variant="subtle"
                        >
                          Encerrar operação
                        </DashboardButton>
                      </>
                    ) : (
                      <DashboardButton
                        disabled={!data.canManage || busy}
                        onClick={() => startOpenOperation(shelter)}
                      >
                        <DashboardIcon name="house" size={16} />
                        Abrir operação de abrigo
                      </DashboardButton>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Painel lateral: famílias acolhidas (check-in/check-out) + demanda logística */}
        <aside aria-label="Detalhes do abrigo selecionado" className="shelters-detail-col">
          {!selectedShelter ? (
            <div className="dashboard-card shelters-empty-card">
              <p>Selecione um abrigo para gerenciar acolhimentos e insumos.</p>
            </div>
          ) : (
            <div className="dashboard-card shelter-detail-panel">
              <div className="shelter-detail-header">
                <div>
                  <span className="shelter-detail-eyebrow">
                    {selectedShelter.neighborhood} · {selectedShelter.municipality}
                  </span>
                  <h2>{selectedShelter.name}</h2>
                  <p className="shelter-card-address">
                    {selectedShelter.address}
                    {selectedShelter.publicContact
                      ? ` · ${selectedShelter.publicContact}`
                      : ""}
                  </p>
                </div>
              </div>

              {!selectedShelter.operation ? (
                <div className="shelter-closed-callout">
                  <p>
                    Este abrigo está em <strong>prontidão (fechado)</strong> e não
                    aparece como ponto aberto no portal <code>/comunidade</code>.
                  </p>
                  <DashboardButton
                    disabled={!data.canManage || busy}
                    onClick={() => startOpenOperation(selectedShelter)}
                  >
                    Abrir operação agora
                  </DashboardButton>
                </div>
              ) : (
                <>
                  {/* Ponte com logística / demanda estimada */}
                  <section className="shelter-logistics-box">
                    <div className="shelter-logistics-head">
                      <h3>Demanda estimada de insumos</h3>
                      <Link
                        className="dashboard-button dashboard-button-secondary"
                        href={buildLogisticsHref(selectedShelter)}
                      >
                        <DashboardIcon name="truck" size={16} />
                        Abrir em Entregas
                      </Link>
                    </div>
                    {selectedShelter.supplyNeeds.length === 0 ? (
                      <p className="shelter-meta-line">
                        Nenhuma família acolhida ainda. Ao registrar o primeiro
                        check-in, a estimativa de colchões, cestas e kits aparece
                        aqui automaticamente.
                      </p>
                    ) : (
                      <ul className="shelter-supply-list">
                        {selectedShelter.supplyNeeds.map((item) => {
                          const lowStock =
                            item.stockAvailable !== null &&
                            item.stockAvailable < item.quantity;
                          return (
                            <li key={item.label}>
                              <div>
                                <strong>{item.label}</strong>
                                <small>
                                  {item.stockMatchName
                                    ? `Estoque (${item.stockMatchName}): ${item.stockAvailable} ${item.unit}`
                                    : "Item sem correspondência direta no estoque"}
                                </small>
                              </div>
                              <StatusBadge variant={lowStock ? "danger" : "info"}>
                                {item.quantity} {item.unit}
                              </StatusBadge>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  {/* Lista de famílias acolhidas com check-out */}
                  <section className="shelter-admissions-section">
                    <div className="shelter-admissions-head">
                      <h3>
                        Famílias acolhidas ({selectedShelter.admissions.length})
                      </h3>
                      <DashboardButton
                        disabled={!data.canManage || busy}
                        onClick={() => startCheckIn(selectedShelter)}
                      >
                        + Check-in
                      </DashboardButton>
                    </div>

                    {selectedShelter.admissions.length > 0 && (
                      <input
                        aria-label="Buscar família ou morador acolhido"
                        className="form-control shelter-family-search"
                        onChange={(e) => setFamilySearch(e.currentTarget.value)}
                        placeholder="Filtrar por nome, membro ou observação..."
                        type="search"
                        value={familySearch}
                      />
                    )}

                    {filteredAdmissions.length === 0 ? (
                      <p className="shelter-meta-line">
                        {selectedShelter.admissions.length === 0
                          ? "Nenhuma família acolhida neste abrigo no momento."
                          : "Nenhuma família corresponde à busca."}
                      </p>
                    ) : (
                      <ul className="shelter-admissions-list">
                        {filteredAdmissions.map((adm) => (
                          <li className="shelter-admission-item" key={adm.id}>
                            <div className="shelter-admission-top">
                              <div>
                                <strong>{adm.responsibleName}</strong>
                                <span className="shelter-admission-meta">
                                  {adm.activePeopleCount} pessoa(s) · Entrada{" "}
                                  {formatDateTimePtBr(adm.enteredAt)}
                                </span>
                              </div>
                              <DashboardButton
                                disabled={!data.canManage || busy}
                                onClick={() =>
                                  void handleCheckOutFamily(selectedShelter, adm)
                                }
                                variant="secondary"
                              >
                                Check-out família
                              </DashboardButton>
                            </div>
                            {adm.observation && (
                              <p className="shelter-admission-obs">
                                {adm.observation}
                              </p>
                            )}
                            <ul className="shelter-people-chips">
                              {adm.people.map((person) => (
                                <li key={person.id}>
                                  <span>{person.name}</span>
                                  {data.canManage && adm.people.length > 1 && (
                                    <button
                                      aria-label={`Registrar saída individual de ${person.name}`}
                                      className="shelter-person-out"
                                      disabled={busy}
                                      onClick={() =>
                                        void handleCheckOutPerson(
                                          selectedShelter,
                                          person.id,
                                          person.name,
                                        )
                                      }
                                      title="Registrar saída individual"
                                      type="button"
                                    >
                                      ×
                                    </button>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Modal: Abrir operação de abrigo */}
      <dialog
        aria-labelledby={openTitleId}
        className="nexus-modal"
        ref={openDialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={openTitleId}>Abrir operação de abrigo</h1>
          <button
            aria-label="Fechar"
            className="nexus-modal-close"
            onClick={() => openDialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          Abrigo: <strong>{dialogShelter?.name}</strong>. Ao abrir a operação, o
          ponto passa a aparecer automaticamente como abrigo aberto em{" "}
          <code>/comunidade</code> e no app móvel.
        </p>
        <form className="nexus-modal-form" onSubmit={handleOpenSubmit}>
          <FormField id={openEventId} label="Evento de desastre vinculado">
            <select
              className="form-control"
              id={openEventId}
              onChange={(e) => setOpenEvent(e.currentTarget.value)}
              value={openEvent}
            >
              <option value="">Sem vínculo específico (prontidão geral)</option>
              {data.events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.status})
                </option>
              ))}
            </select>
          </FormField>
          <FormField
            id={openCapId}
            label="Capacidade operacional nesta emergência (pessoas)"
          >
            <input
              className="form-control"
              id={openCapId}
              min={1}
              max={100000}
              onChange={(e) => setOpenCapacity(e.currentTarget.value)}
              required
              type="number"
              value={openCapacity}
            />
          </FormField>
          <FormField id={openReasonId} label="Justificativa / despacho operacional">
            <input
              className="form-control"
              id={openReasonId}
              maxLength={300}
              minLength={3}
              onChange={(e) => setOpenReason(e.currentTarget.value)}
              required
              type="text"
              value={openReason}
            />
          </FormField>
          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => openDialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Abrindo..." : "Confirmar abertura"}
            </DashboardButton>
          </div>
        </form>
      </dialog>

      {/* Modal: Ajustar capacidade operacional */}
      <dialog
        aria-labelledby={capTitleId}
        className="nexus-modal"
        ref={capacityDialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={capTitleId}>Ajustar capacidade operacional</h1>
          <button
            aria-label="Fechar"
            className="nexus-modal-close"
            onClick={() => capacityDialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          Abrigo: <strong>{dialogShelter?.name}</strong> (ocupação atual:{" "}
          {dialogShelter?.operation?.occupied ?? 0} pessoas).
        </p>
        <form className="nexus-modal-form" onSubmit={handleCapacitySubmit}>
          <FormField id={capValueId} label="Nova capacidade operacional (pessoas)">
            <input
              className="form-control"
              id={capValueId}
              min={1}
              max={100000}
              onChange={(e) => setNewCapacity(e.currentTarget.value)}
              required
              type="number"
              value={newCapacity}
            />
          </FormField>
          <FormField id={capReasonId} label="Justificativa (obrigatória para auditoria)">
            <input
              className="form-control"
              id={capReasonId}
              maxLength={300}
              minLength={3}
              onChange={(e) => setCapReason(e.currentTarget.value)}
              required
              type="text"
              value={capReason}
            />
          </FormField>
          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => capacityDialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Salvando..." : "Salvar capacidade"}
            </DashboardButton>
          </div>
        </form>
      </dialog>

      {/* Modal: Encerrar operação */}
      <dialog
        aria-labelledby={closeTitleId}
        className="nexus-modal"
        ref={closeDialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={closeTitleId}>Encerrar operação de abrigo</h1>
          <button
            aria-label="Fechar"
            className="nexus-modal-close"
            onClick={() => closeDialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          Ao encerrar <strong>{dialogShelter?.name}</strong>, o abrigo deixa de
          aparecer como aberto em <code>/comunidade</code>, preservando todo o
          histórico auditado.
        </p>
        <form className="nexus-modal-form" onSubmit={handleCloseSubmit}>
          {dialogShelter?.operation &&
            dialogShelter.operation.activeFamiliesCount > 0 && (
              <label className="stock-checkbox">
                <input
                  checked={forceCheckout}
                  onChange={(e) => setForceCheckout(e.currentTarget.checked)}
                  type="checkbox"
                />
                <span>
                  Registrar saída imediata das{" "}
                  <strong>
                    {dialogShelter.operation.activeFamiliesCount} família(s)
                  </strong>{" "}
                  ({dialogShelter.operation.occupied} pessoas) ainda acolhidas ao
                  encerrar.
                </span>
              </label>
            )}
          <FormField id={closeReasonId} label="Motivo do encerramento">
            <input
              className="form-control"
              id={closeReasonId}
              maxLength={300}
              minLength={3}
              onChange={(e) => setCloseReason(e.currentTarget.value)}
              required
              type="text"
              value={closeReason}
            />
          </FormField>
          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => closeDialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Encerrando..." : "Confirmar encerramento"}
            </DashboardButton>
          </div>
        </form>
      </dialog>

      {/* Modal: Check-in de família */}
      <dialog
        aria-labelledby={checkInTitleId}
        className="nexus-modal nexus-modal--wide"
        ref={checkInDialogRef}
      >
        <div className="nexus-modal-header">
          <h1 id={checkInTitleId}>Check-in de família acolhida</h1>
          <button
            aria-label="Fechar"
            className="nexus-modal-close"
            onClick={() => checkInDialogRef.current?.close()}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="nexus-modal-subtitle">
          Abrigo: <strong>{dialogShelter?.name}</strong> · Ocupação atual:{" "}
          <strong>
            {dialogShelter?.operation?.occupied ?? 0} /{" "}
            {dialogShelter?.operation?.operationalCapacity ?? 0}
          </strong>
          {dialogShelter?.alertLevel === "overflow" ||
          dialogShelter?.alertLevel === "critical"
            ? " (Atenção: abrigo em lotação crítica/excedente — a justificativa será auditada em dc.auditoria)."
            : ""}
        </p>
        <form className="nexus-modal-form" onSubmit={handleCheckInSubmit}>
          <div className="nexus-modal-grid">
            <FormField id={checkInRespId} label="Nome do responsável familiar *">
              <input
                autoFocus
                className="form-control"
                id={checkInRespId}
                maxLength={140}
                minLength={3}
                onChange={(e) => setRespName(e.currentTarget.value)}
                placeholder="Ex.: Ana Paula Ferreira"
                required
                type="text"
                value={respName}
              />
            </FormField>
            <FormField id={checkInCountId} label="Total de pessoas da família *">
              <input
                className="form-control"
                id={checkInCountId}
                max={15}
                min={1}
                onChange={(e) => setTotalPeople(e.currentTarget.value)}
                required
                type="number"
                value={totalPeople}
              />
            </FormField>
          </div>
          <div className="nexus-modal-grid">
            <FormField id={checkInCpfId} label="CPF do responsável (opcional)">
              <input
                className="form-control"
                id={checkInCpfId}
                maxLength={14}
                onChange={(e) => setRespCpf(e.currentTarget.value)}
                placeholder="000.000.000-00"
                type="text"
                value={respCpf}
              />
            </FormField>
            <FormField id={checkInPhoneId} label="Telefone / WhatsApp (opcional)">
              <input
                className="form-control"
                id={checkInPhoneId}
                maxLength={20}
                onChange={(e) => setRespPhone(e.currentTarget.value)}
                placeholder="(53) 99999-0000"
                type="tel"
                value={respPhone}
              />
            </FormField>
          </div>
          <FormField
            id={checkInMembersId}
            label="Nomes dos demais integrantes (opcional — separados por vírgula)"
          >
            <input
              className="form-control"
              id={checkInMembersId}
              onChange={(e) => setAdditionalNamesText(e.currentTarget.value)}
              placeholder="Ex.: Pedro Ferreira, Maria Ferreira (se vazio, registra acompanhantes numerados)"
              type="text"
              value={additionalNamesText}
            />
          </FormField>
          <FormField
            id={checkInObsId}
            label="Vulnerabilidades / necessidades (idoso, bebê, PcD, medicação, pet)"
          >
            <input
              className="form-control"
              id={checkInObsId}
              maxLength={400}
              onChange={(e) => setAdmissionObs(e.currentTarget.value)}
              placeholder="Ex.: 1 idoso acamado, 1 criança de 2 anos (precisa fralda M e colchão extra)"
              type="text"
              value={admissionObs}
            />
          </FormField>
          <FormField id={checkInReasonId} label="Justificativa do registro (auditoria)">
            <input
              className="form-control"
              id={checkInReasonId}
              maxLength={300}
              minLength={3}
              onChange={(e) => setCheckInReason(e.currentTarget.value)}
              required
              type="text"
              value={checkInReason}
            />
          </FormField>
          <div className="nexus-modal-actions">
            <DashboardButton
              onClick={() => checkInDialogRef.current?.close()}
              variant="secondary"
            >
              Cancelar
            </DashboardButton>
            <DashboardButton disabled={busy} type="submit">
              {busy ? "Registrando..." : "Confirmar check-in"}
            </DashboardButton>
          </div>
        </form>
      </dialog>
    </div>
  );
}
