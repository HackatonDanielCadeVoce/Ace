"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import type { ProtocolOperationsData } from "@/lib/protocol-operations-contracts";

import { DashboardIcon } from "../icon";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
  StatusBadge,
} from "../ui";

interface ProtocolOperationsPanelProps {
  canManage: boolean;
  canInspect: boolean;
  canIssue: boolean;
  protocolNumber: string;
  simulation: boolean;
}

type StageId = "triage" | "inspection" | "files" | "laudo";

function localDateTime(value: string | null): string {
  if (!value) return "Sem prazo";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value));
}

function workflowStatus(value: string): string {
  const statuses: Record<string, string> = {
    aberto: "Aberto",
    em_analise: "Em análise",
    em_execucao: "Em execução",
    suspenso: "Suspenso",
    encerrado: "Encerrado",
    cancelado: "Cancelado",
    pendente: "Pendente",
    concluida: "Concluída",
    cancelada: "Cancelada",
    enviado: "Enviado",
    recebido: "Em quarentena",
    concluido: "Concluído",
    solicitada: "Solicitada",
    agendada: "Agendada",
    realizada: "Realizada",
    deferida: "Deferida",
    atendida: "Atendida",
    indeferida: "Indeferida",
    bloqueado: "Bloqueado",
    disponivel: "Disponível",
  };
  return statuses[value] ?? value;
}

function statusBadgeVariant(
  status: string,
): "success" | "warning" | "info" | "attention" | "danger" | "neutral" {
  if (
    ["concluida", "concluido", "realizada", "deferida", "atendida", "disponivel", "encerrado"].includes(
      status,
    )
  ) {
    return "success";
  }
  if (["agendada", "em_execucao", "em_analise"].includes(status)) {
    return "warning";
  }
  if (["enviado", "recebido", "solicitada", "pendente"].includes(status)) {
    return "attention";
  }
  if (["bloqueado", "indeferida"].includes(status)) {
    return "danger";
  }
  if (["cancelado", "cancelada", "suspenso"].includes(status)) {
    return "neutral";
  }
  return "info";
}

function computeStageRecommendation(data: ProtocolOperationsData): {
  recommendedStage: StageId;
  title: string;
  description: string;
  ctaLabel: string;
} {
  if (data.status === "encerrado") {
    return {
      recommendedStage: data.documents.length > 0 ? "laudo" : "triage",
      title: "Protocolo encerrado",
      description:
        "Todas as etapas foram concluídas e registradas em auditoria. Você pode consultar os laudos emitidos ou reabrir com justificativa na Etapa 1.",
      ctaLabel: data.documents.length > 0 ? "Ver laudos emitidos" : "Ver histórico na Etapa 1",
    };
  }
  if (data.status === "cancelado") {
    return {
      recommendedStage: "triage",
      title: "Protocolo cancelado",
      description:
        "Este protocolo foi cancelado. Caso precise retomar o atendimento, atualize a situação na Etapa 1 informando o motivo.",
      ctaLabel: "Ir para Etapa 1",
    };
  }

  const hasIssuedDoc = data.documents.length > 0;
  const pendingForwards = data.forwards.filter(
    (f) => !["concluido", "cancelado"].includes(f.status),
  );
  const pendingTasks = data.tasks.filter(
    (t) => !["concluida", "cancelada"].includes(t.status),
  );
  const scheduledInspections = data.inspections.filter(
    (i) => i.status === "agendada",
  );
  const doneInspections = data.inspections.filter(
    (i) => i.status === "realizada",
  );
  const quarantineFiles = data.files.filter((f) => f.status === "recebido");
  const readyFiles = data.files.filter((f) => f.status === "disponivel");
  const pendingRequests = data.requests.filter((r) =>
    ["solicitada", "em_analise"].includes(r.status),
  );
  const approvedRequests = data.requests.filter((r) =>
    ["deferida", "atendida"].includes(r.status),
  );

  if (hasIssuedDoc) {
    if (pendingForwards.length > 0 || pendingTasks.length > 0) {
      return {
        recommendedStage: "triage",
        title: "Laudo emitido — conclua pendências para encerrar",
        description: `O laudo já foi emitido, mas ainda restam ${pendingForwards.length} encaminhamento(s) e ${pendingTasks.length} tarefa(s) abertos antes do encerramento.`,
        ctaLabel: "Concluir pendências (Etapa 1)",
      };
    }
    return {
      recommendedStage: "laudo",
      title: "Laudo oficial emitido — pronto para entrega ou encerramento",
      description:
        "Baixe o PDF do laudo emitido na Etapa 4 ou altere a situação do protocolo para Encerrado na Etapa 1.",
      ctaLabel: "Ver laudo emitido (Etapa 4)",
    };
  }

  if (quarantineFiles.length > 0) {
    return {
      recommendedStage: "files",
      title: `${quarantineFiles.length} arquivo(s) aguardando revisão de quarentena`,
      description:
        "Libere o arquivo enviado como 'Disponível' na Etapa 3 para que ele possa ser vinculado na emissão do laudo.",
      ctaLabel: "Revisar arquivos (Etapa 3)",
    };
  }

  if (
    doneInspections.length > 0 &&
    readyFiles.length > 0 &&
    approvedRequests.length > 0
  ) {
    return {
      recommendedStage: "laudo",
      title: "Todos os pré-requisitos prontos para emitir o laudo",
      description:
        "Solicitação deferida, vistoria realizada e arquivo revisado estão concluídos. Emita o laudo oficial na Etapa 4.",
      ctaLabel: "Emitir laudo agora (Etapa 4)",
    };
  }

  if (scheduledInspections.length > 0) {
    return {
      recommendedStage: "inspection",
      title: "Vistoria agendada — registre conclusões e recomendações",
      description:
        "Após a visita em campo, preencha conclusões e recomendações na Etapa 2 para liberar o envio de anexos e a emissão do laudo.",
      ctaLabel: "Registrar vistoria (Etapa 2)",
    };
  }

  if (doneInspections.length > 0 && readyFiles.length === 0) {
    return {
      recommendedStage: "files",
      title: "Vistoria concluída — anexe e revise o arquivo do laudo",
      description:
        "Envie o PDF do laudo ou fotos técnicas na Etapa 3 e marque como disponível após revisão.",
      ctaLabel: "Enviar anexo (Etapa 3)",
    };
  }

  if (pendingRequests.length > 0 && doneInspections.length > 0) {
    return {
      recommendedStage: "laudo",
      title: "Solicitação de laudo aguardando deferimento",
      description:
        "A vistoria já foi realizada. Defira a solicitação de laudo na Etapa 4 para habilitar a emissão.",
      ctaLabel: "Analisar solicitação (Etapa 4)",
    };
  }

  if (pendingForwards.length > 0) {
    return {
      recommendedStage: "triage",
      title: `Aguardando retorno de ${pendingForwards.length} órgão(s) parceiro(s)`,
      description:
        "Acompanhe ou conclua os encaminhamentos na Etapa 1, ou agende a vistoria técnica em campo na Etapa 2.",
      ctaLabel: "Acompanhar órgãos (Etapa 1)",
    };
  }

  if (doneInspections.length === 0) {
    return {
      recommendedStage: "inspection",
      title: "Próximo passo: agendar vistoria técnica no imóvel",
      description:
        "Defina a data e o imóvel na Etapa 2 para avaliar as condições em campo antes da emissão de laudo.",
      ctaLabel: "Agendar vistoria (Etapa 2)",
    };
  }

  return {
    recommendedStage: "triage",
    title: "Acompanhamento em andamento",
    description:
      "Gerencie tarefas, encaminhamentos a órgãos parceiros e a situação geral do protocolo.",
    ctaLabel: "Abrir Etapa 1",
  };
}

export function ProtocolOperationsPanel({
  canManage,
  canInspect,
  canIssue,
  protocolNumber,
  simulation,
}: ProtocolOperationsPanelProps) {
  const router = useRouter();
  const [data, setData] = useState<ProtocolOperationsData | null>(null);
  const [activeStage, setActiveStage] = useState<StageId>("triage");
  const initializedStageRef = useRef(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const loadOperations = useCallback(async () => {
    const response = await fetch(
      `/api/interno/protocolos/${encodeURIComponent(protocolNumber)}/operations`,
      { cache: "no-store" },
    );
    const payload = (await response.json()) as
      | ProtocolOperationsData
      | { error?: string };
    if (!response.ok) {
      throw new Error(
        "error" in payload
          ? payload.error
          : "Não foi possível carregar as operações.",
      );
    }
    const loaded = payload as ProtocolOperationsData;
    setData(loaded);
    if (!initializedStageRef.current) {
      initializedStageRef.current = true;
      const rec = computeStageRecommendation(loaded);
      setActiveStage(rec.recommendedStage);
    }
  }, [protocolNumber]);

  useEffect(() => {
    if (simulation) return;
    loadOperations().catch((loadError: unknown) => {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Não foi possível carregar as operações.",
      );
    });
  }, [loadOperations, simulation]);

  async function sendJson(
    path: string,
    body: Record<string, string | null>,
  ): Promise<void> {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as {
        error?: string;
        updatedAt?: string;
        status?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível concluir a operação.");
      }
      setMessage("Alteração registrada com sucesso.");
      await loadOperations();
      router.refresh();
    } catch (operationError) {
      setError(
        operationError instanceof Error
          ? operationError.message
          : "Não foi possível concluir a operação.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitJsonForm(
    event: React.FormEvent<HTMLFormElement>,
    action: string,
    endpoint = "workflow",
  ) {
    event.preventDefault();
    if (!data) return;
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const payload: Record<string, string | null> = {
      action,
      expectedUpdatedAt: data.updatedAt,
    };
    values.forEach((value, key) => {
      if (typeof value === "string") payload[key] = value || null;
    });
    for (const key of ["scheduledAt", "dueAt"]) {
      if (payload[key]) {
        const parsed = new Date(payload[key] as string);
        if (!Number.isFinite(parsed.getTime())) {
          setError("Data e hora inválidas.");
          return;
        }
        payload[key] = parsed.toISOString();
      }
    }
    await sendJson(
      `/api/interno/protocolos/${encodeURIComponent(protocolNumber)}/${endpoint}`,
      payload,
    );
    formElement.reset();
  }

  async function uploadFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const form = new FormData(formElement);
      form.set("protocolNumber", protocolNumber);
      const response = await fetch(
        `/api/interno/protocolos/${encodeURIComponent(protocolNumber)}/arquivos`,
        { method: "POST", body: form },
      );
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível armazenar o arquivo.");
      }
      setMessage("Arquivo enviado em quarentena. Revise-o abaixo para liberar.");
      formElement.reset();
      await loadOperations();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Não foi possível armazenar o arquivo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function reviewFile(
    fileId: string,
    decision: "disponivel" | "bloqueado",
    reason: string,
  ) {
    await sendJson(`/api/interno/arquivos/${fileId}/review`, {
      decision,
      reason,
    });
  }

  const recommendation = useMemo(
    () => (data ? computeStageRecommendation(data) : null),
    [data],
  );

  if (!canManage && !canInspect && !canIssue) return null;

  if (simulation) {
    return (
      <p className="protocol-empty-message" role="status">
        Comandos e arquivos estão desabilitados no modo de simulação.
      </p>
    );
  }

  if (!data) {
    return (
      <div className="protocol-operations">
        {error ? (
          <p className="protocol-operation-error" role="alert">
            {error}
          </p>
        ) : (
          <p className="dashboard-feedback" role="status">
            Carregando etapas do protocolo…
          </p>
        )}
      </div>
    );
  }

  const doneInspections = data.inspections.filter((i) => i.status === "realizada");
  const scheduledInspections = data.inspections.filter((i) => i.status === "agendada");
  const readyFiles = data.files.filter((f) => f.status === "disponivel");
  const quarantineFiles = data.files.filter((f) => f.status === "recebido");
  const approvedRequests = data.requests.filter((r) =>
    ["deferida", "atendida"].includes(r.status),
  );
  const pendingForwards = data.forwards.filter(
    (f) => !["concluido", "cancelado"].includes(f.status),
  );
  const pendingTasks = data.tasks.filter(
    (t) => !["concluida", "cancelada"].includes(t.status),
  );

  const stages: Array<{
    id: StageId;
    stepNumber: number;
    title: string;
    subtitle: string;
    done: boolean;
    badge?: string;
    allowed: boolean;
  }> = [
    {
      id: "triage",
      stepNumber: 1,
      title: "Triagem e Órgãos",
      subtitle:
        pendingForwards.length > 0 || pendingTasks.length > 0
          ? `${pendingForwards.length} órgão(s) · ${pendingTasks.length} tarefa(s) abertas`
          : `Situação: ${workflowStatus(data.status)}`,
      done:
        data.status === "encerrado" ||
        (Boolean(data.responsibleId) &&
          pendingForwards.length === 0 &&
          pendingTasks.length === 0 &&
          data.status !== "aberto"),
      allowed: canManage,
    },
    {
      id: "inspection",
      stepNumber: 2,
      title: "Vistoria em Campo",
      subtitle:
        doneInspections.length > 0
          ? `${doneInspections.length} realizada(s)`
          : scheduledInspections.length > 0
            ? `${scheduledInspections.length} agendada(s)`
            : "Nenhuma agendada",
      done: doneInspections.length > 0,
      allowed: canInspect,
    },
    {
      id: "files",
      stepNumber: 3,
      title: "Anexos e Quarentena",
      subtitle:
        quarantineFiles.length > 0
          ? `${quarantineFiles.length} em quarentena`
          : readyFiles.length > 0
            ? `${readyFiles.length} disponível(is)`
            : "Nenhum arquivo",
      done: readyFiles.length > 0 && quarantineFiles.length === 0,
      allowed: canInspect || canIssue,
    },
    {
      id: "laudo",
      stepNumber: 4,
      title: "Solicitação e Laudo",
      subtitle:
        data.documents.length > 0
          ? `${data.documents.length} laudo(s) emitido(s)`
          : approvedRequests.length > 0
            ? "Solicitação deferida"
            : data.requests.length > 0
              ? "Aguarda deferimento"
              : "Sem solicitação",
      done: data.documents.length > 0,
      allowed: canIssue || canManage,
    },
  ];

  const canEmitNow =
    approvedRequests.length > 0 &&
    doneInspections.length > 0 &&
    readyFiles.length > 0;

  return (
    <div className="protocol-operations">
      {/* 1. Barra Visual de Etapas (Stepper clicável) */}
      <nav
        aria-label="Etapas do atendimento do protocolo"
        className="protocol-stepper"
        role="tablist"
      >
        {stages.map((stage) => {
          const isActive = activeStage === stage.id;
          return (
            <button
              aria-selected={isActive}
              className={`protocol-step-tab ${isActive ? "is-active" : ""} ${
                stage.done ? "is-done" : ""
              }`.trim()}
              disabled={!stage.allowed}
              key={stage.id}
              onClick={() => setActiveStage(stage.id)}
              role="tab"
              type="button"
            >
              <span className="protocol-step-badge">
                {stage.done ? (
                  <DashboardIcon name="check" size={14} />
                ) : (
                  stage.stepNumber
                )}
              </span>
              <span className="protocol-step-copy">
                <strong>
                  Etapa {stage.stepNumber} · {stage.title}
                </strong>
                <small>{stage.subtitle}</small>
              </span>
            </button>
          );
        })}
      </nav>

      {/* 2. Banner de Próxima Ação Recomendada */}
      {recommendation && (
        <section
          aria-label="Próxima ação recomendada"
          className={`protocol-next-action-banner ${
            data.status === "encerrado" || data.documents.length > 0
              ? "is-success"
              : ""
          }`.trim()}
          role="status"
        >
          <div className="protocol-next-action-copy">
            <span className="protocol-next-action-eyebrow">
              Próxima ação recomendada
            </span>
            <strong>{recommendation.title}</strong>
            <p>{recommendation.description}</p>
          </div>
          {activeStage !== recommendation.recommendedStage && (
            <DashboardButton
              onClick={() => setActiveStage(recommendation.recommendedStage)}
              variant="secondary"
            >
              {recommendation.ctaLabel} →
            </DashboardButton>
          )}
        </section>
      )}

      {error && (
        <p className="protocol-operation-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="protocol-operation-success" role="status">
          {message}
        </p>
      )}

      {/* ETAPA 1: TRIAGEM, TAREFAS E ÓRGÃOS */}
      {activeStage === "triage" && canManage && (
        <DashboardCard
          className="protocol-operation-card"
          labelledBy="protocol-workflow-title"
        >
          <DashboardSectionHeading
            id="protocol-workflow-title"
            title="Etapa 1 · Triagem, Responsável, Tarefas e Órgãos"
          />
          <p className="protocol-stage-hint">
            Defina a situação atual, o operador responsável, crie tarefas internas
            e encaminhe o protocolo para secretarias ou órgãos parceiros (SAS,
            SANEP, SMO, SMQA, Bombeiros).
          </p>

          <div className="protocol-stage-subsection">
            <h3>Situação e responsável</h3>
            <form
              className="protocol-operation-form"
              onSubmit={(event) => submitJsonForm(event, "status")}
            >
              <label>
                Situação do protocolo
                <select
                  defaultValue={data.status}
                  key={data.status}
                  name="status"
                >
                  <option value="aberto">Aberto</option>
                  <option value="em_analise">Em análise</option>
                  <option value="em_execucao">Em execução</option>
                  <option value="suspenso">Suspenso</option>
                  <option value="encerrado">Encerrado</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </label>
              <label>
                Motivo (obrigatório ao encerrar, cancelar ou reabrir)
                <input
                  maxLength={500}
                  name="reason"
                  placeholder="Ex.: Vistoria e laudo concluídos"
                />
              </label>
              <button disabled={busy} type="submit">
                Atualizar situação
              </button>
            </form>

            <form
              className="protocol-operation-form"
              onSubmit={(event) => submitJsonForm(event, "assign")}
            >
              <label>
                Responsável do protocolo
                <select
                  defaultValue={data.responsibleId ?? ""}
                  key={data.responsibleId ?? "none"}
                  name="responsibleId"
                >
                  <option value="">Sem responsável</option>
                  {data.options.users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={busy} type="submit">
                Salvar responsável
              </button>
            </form>
          </div>

          <div className="protocol-stage-subsection">
            <h3>Encaminhamentos a órgãos ({data.forwards.length})</h3>
            <form
              className="protocol-operation-form"
              onSubmit={(event) => submitJsonForm(event, "forward.create")}
            >
              <label>
                Encaminhar para
                <select defaultValue="" name="organizationId" required>
                  <option disabled value="">
                    Selecione um órgão
                  </option>
                  {data.options.organizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Motivo do encaminhamento
                <input
                  maxLength={1000}
                  minLength={3}
                  name="reason"
                  placeholder="Ex.: Solicitar parecer ou intervenção técnica"
                  required
                />
              </label>
              <label>
                Prazo (opcional)
                <input name="dueAt" type="datetime-local" />
              </label>
              <button disabled={busy} type="submit">
                Encaminhar
              </button>
            </form>
            {data.forwards.length === 0 ? (
              <p className="protocol-empty-message">
                Nenhum encaminhamento registrado ainda.
              </p>
            ) : (
              <ul className="protocol-operation-list">
                {data.forwards.map((forward) => (
                  <li key={forward.id}>
                    <span>
                      <div className="protocol-item-title-row">
                        <strong>{forward.organization}</strong>
                        <StatusBadge variant={statusBadgeVariant(forward.status)}>
                          {workflowStatus(forward.status)}
                        </StatusBadge>
                      </div>
                      <span>Prazo: {localDateTime(forward.dueAt)}</span>
                    </span>
                    {!["concluido", "cancelado"].includes(forward.status) && (
                      <form
                        onSubmit={(event) =>
                          submitJsonForm(event, "forward.transition")
                        }
                      >
                        <input name="forwardId" type="hidden" value={forward.id} />
                        <input
                          name="itemUpdatedAt"
                          type="hidden"
                          value={forward.updatedAt}
                        />
                        <label
                          className="sr-only"
                          htmlFor={`forward-status-${forward.id}`}
                        >
                          Nova situação do encaminhamento
                        </label>
                        <select
                          defaultValue="concluido"
                          id={`forward-status-${forward.id}`}
                          name="status"
                        >
                          <option value="recebido">Recebido</option>
                          <option value="em_execucao">Em execução</option>
                          <option value="concluido">Concluído</option>
                          <option value="cancelado">Cancelado</option>
                        </select>
                        <label
                          className="sr-only"
                          htmlFor={`forward-result-${forward.id}`}
                        >
                          Resultado
                        </label>
                        <input
                          id={`forward-result-${forward.id}`}
                          maxLength={1000}
                          name="result"
                          placeholder="Resultado ao finalizar"
                        />
                        <button disabled={busy} type="submit">
                          Salvar
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="protocol-stage-subsection">
            <h3>Tarefas internas ({data.tasks.length})</h3>
            <form
              className="protocol-operation-form"
              onSubmit={(event) => submitJsonForm(event, "task.create")}
            >
              <label>
                Nova tarefa
                <input
                  maxLength={1000}
                  minLength={3}
                  name="description"
                  placeholder="Ex.: Confirmar contato da família antes da vistoria"
                  required
                />
              </label>
              <label>
                Pessoa responsável
                <select defaultValue="" name="responsibleId">
                  <option value="">Não atribuída</option>
                  {data.options.users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Prazo (opcional)
                <input name="dueAt" type="datetime-local" />
              </label>
              <button disabled={busy} type="submit">
                Criar tarefa
              </button>
            </form>
            {data.tasks.length === 0 ? (
              <p className="protocol-empty-message">
                Nenhuma tarefa interna criada neste protocolo.
              </p>
            ) : (
              <ul className="protocol-operation-list">
                {data.tasks.map((task) => (
                  <li key={task.id}>
                    <span>
                      <div className="protocol-item-title-row">
                        <strong>Tarefa</strong>
                        <StatusBadge variant={statusBadgeVariant(task.status)}>
                          {workflowStatus(task.status)}
                        </StatusBadge>
                      </div>
                      <span>
                        {task.assignee ?? "Sem responsável"} · prazo:{" "}
                        {localDateTime(task.dueAt)}
                      </span>
                    </span>
                    {!["concluida", "cancelada"].includes(task.status) && (
                      <form
                        onSubmit={(event) =>
                          submitJsonForm(event, "task.transition")
                        }
                      >
                        <input name="taskId" type="hidden" value={task.id} />
                        <input
                          name="itemUpdatedAt"
                          type="hidden"
                          value={task.updatedAt}
                        />
                        <label
                          className="sr-only"
                          htmlFor={`task-status-${task.id}`}
                        >
                          Nova situação da tarefa
                        </label>
                        <select
                          defaultValue="concluida"
                          id={`task-status-${task.id}`}
                          name="status"
                        >
                          <option value="em_execucao">Em execução</option>
                          <option value="concluida">Concluída</option>
                          <option value="cancelada">Cancelada</option>
                        </select>
                        <label
                          className="sr-only"
                          htmlFor={`task-result-${task.id}`}
                        >
                          Resultado
                        </label>
                        <input
                          id={`task-result-${task.id}`}
                          maxLength={1000}
                          name="result"
                          placeholder="Resultado ao finalizar"
                        />
                        <button disabled={busy} type="submit">
                          Salvar
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DashboardCard>
      )}

      {/* ETAPA 2: VISTORIA EM CAMPO */}
      {activeStage === "inspection" && canInspect && (
        <DashboardCard
          className="protocol-operation-card"
          labelledBy="protocol-inspections-title"
        >
          <DashboardSectionHeading
            id="protocol-inspections-title"
            title="Etapa 2 · Vistoria Técnica em Campo"
          />
          <p className="protocol-stage-hint">
            Agende a visita técnica no imóvel e, após a ida a campo, registre as
            conclusões e recomendações. Uma vistoria <strong>Realizada</strong> é
            pré-requisito obrigatório para emitir o laudo.
          </p>

          <div className="protocol-stage-subsection">
            <h3>Vistorias registradas ({data.inspections.length})</h3>
            {data.inspections.length === 0 ? (
              <p className="protocol-empty-message">
                Nenhuma vistoria agendada ainda. Use o formulário abaixo para
                agendar a primeira visita.
              </p>
            ) : (
              <ul className="protocol-operation-list">
                {data.inspections.map((inspection) => (
                  <li key={inspection.id}>
                    <span>
                      <div className="protocol-item-title-row">
                        <strong>Vistoria #{inspection.id.slice(0, 8)}</strong>
                        <StatusBadge variant={statusBadgeVariant(inspection.status)}>
                          {workflowStatus(inspection.status)}
                        </StatusBadge>
                      </div>
                      <span>
                        {inspection.performedAt
                          ? `Realizada em ${localDateTime(inspection.performedAt)}`
                          : `Agendada para ${localDateTime(inspection.scheduledAt)}`}
                      </span>
                    </span>
                    {inspection.status === "agendada" && (
                      <div className="protocol-operation-inspection-actions">
                        <form
                          onSubmit={(event) =>
                            submitJsonForm(event, "complete", "inspections")
                          }
                        >
                          <input name="action" type="hidden" value="complete" />
                          <input
                            name="inspectionId"
                            type="hidden"
                            value={inspection.id}
                          />
                          <input
                            name="itemUpdatedAt"
                            type="hidden"
                            value={inspection.updatedAt}
                          />
                          <label>
                            Conclusões técnicas (mín. 10 caracteres)
                            <textarea
                              maxLength={5000}
                              minLength={10}
                              name="conclusions"
                              placeholder="Descreva as condições estruturais/ambientais observadas em campo..."
                              required
                            />
                          </label>
                          <label>
                            Recomendações (mín. 10 caracteres)
                            <textarea
                              maxLength={5000}
                              minLength={10}
                              name="recommendations"
                              placeholder="Ex.: Interdição parcial, escoramento, encaminhamento social..."
                              required
                            />
                          </label>
                          <label>
                            Motivo do registro (auditoria)
                            <input
                              defaultValue="Registro de vistoria técnica realizada em campo"
                              maxLength={500}
                              minLength={3}
                              name="reason"
                              required
                            />
                          </label>
                          <button disabled={busy} type="submit">
                            Registrar vistoria realizada
                          </button>
                        </form>
                        <form
                          onSubmit={(event) =>
                            submitJsonForm(event, "cancel", "inspections")
                          }
                        >
                          <input name="action" type="hidden" value="cancel" />
                          <input
                            name="inspectionId"
                            type="hidden"
                            value={inspection.id}
                          />
                          <input
                            name="itemUpdatedAt"
                            type="hidden"
                            value={inspection.updatedAt}
                          />
                          <label>
                            Motivo do cancelamento
                            <input
                              maxLength={500}
                              minLength={3}
                              name="reason"
                              placeholder="Ex.: Imóvel fechado, reagendado"
                              required
                            />
                          </label>
                          <button disabled={busy} type="submit">
                            Cancelar vistoria
                          </button>
                        </form>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="protocol-stage-subsection">
            <h3>Agendar nova vistoria</h3>
            <form
              className="protocol-operation-form"
              onSubmit={(event) =>
                submitJsonForm(event, "schedule", "inspections")
              }
            >
              <input name="action" type="hidden" value="schedule" />
              <label>
                Imóvel vinculado
                <select
                  defaultValue={data.options.properties[0]?.id ?? ""}
                  name="propertyId"
                  required
                >
                  <option disabled value="">
                    Selecione um imóvel
                  </option>
                  {data.options.properties.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.neighborhood} · {property.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Data e hora futura
                <input name="scheduledAt" required type="datetime-local" />
              </label>
              <label>
                Motivo do agendamento
                <input
                  defaultValue="Agendamento de vistoria técnica da Defesa Civil"
                  maxLength={500}
                  minLength={3}
                  name="reason"
                  required
                />
              </label>
              <button disabled={busy} type="submit">
                Agendar vistoria
              </button>
            </form>
          </div>
        </DashboardCard>
      )}

      {/* ETAPA 3: ANEXOS E REVISÃO DE QUARENTENA */}
      {activeStage === "files" && (canInspect || canIssue) && (
        <DashboardCard
          className="protocol-operation-card"
          labelledBy="protocol-files-title"
        >
          <DashboardSectionHeading
            id="protocol-files-title"
            title="Etapa 3 · Anexos Técnicos e Revisão de Quarentena"
          />
          <p className="protocol-stage-hint">
            Envie o PDF do laudo ou fotos da vistoria (armazenados primeiro em{" "}
            <strong>quarentena</strong> por segurança). Em seguida, revise e
            marque como <strong>Disponível</strong> para liberar na Etapa 4.
          </p>

          {canInspect && (
            <div className="protocol-stage-subsection">
              <h3>Enviar arquivo para quarentena</h3>
              {!data.inspections.some((i) =>
                ["agendada", "realizada"].includes(i.status),
              ) ? (
                <div className="protocol-stage-blocker">
                  <p>
                    É necessário ter ao menos uma vistoria agendada ou realizada
                    para anexar arquivos.
                  </p>
                  <DashboardButton
                    onClick={() => setActiveStage("inspection")}
                    variant="secondary"
                  >
                    Ir para Etapa 2 · Vistoria →
                  </DashboardButton>
                </div>
              ) : (
                <form className="protocol-operation-form" onSubmit={uploadFile}>
                  <label>
                    Vistoria para anexar
                    <select
                      defaultValue={
                        doneInspections[0]?.id ?? scheduledInspections[0]?.id ?? ""
                      }
                      name="inspectionId"
                      required
                    >
                      <option disabled value="">
                        Selecione uma vistoria
                      </option>
                      {data.inspections
                        .filter((i) =>
                          ["agendada", "realizada"].includes(i.status),
                        )
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            {workflowStatus(i.status)} ·{" "}
                            {localDateTime(i.performedAt ?? i.scheduledAt)} (
                            {i.id.slice(0, 8)})
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Arquivo (PDF, JPEG ou PNG · até 10 MB)
                    <input
                      accept="application/pdf,image/jpeg,image/png"
                      name="file"
                      required
                      type="file"
                    />
                  </label>
                  <button disabled={busy} type="submit">
                    Enviar para quarentena
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="protocol-stage-subsection">
            <h3>Arquivos do protocolo ({data.files.length})</h3>
            {data.files.length === 0 ? (
              <p className="protocol-empty-message">
                Nenhum arquivo anexado até o momento.
              </p>
            ) : (
              <ul className="protocol-operation-list">
                {data.files.map((file) => (
                  <li key={file.id}>
                    <span>
                      <div className="protocol-item-title-row">
                        <strong>{file.name}</strong>
                        <StatusBadge variant={statusBadgeVariant(file.status)}>
                          {workflowStatus(file.status)}
                        </StatusBadge>
                      </div>
                      <span>Recebido em {localDateTime(file.receivedAt)}</span>
                    </span>
                    {file.status === "recebido" && canIssue ? (
                      <form
                        className="protocol-file-review"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const form = new FormData(event.currentTarget);
                          void reviewFile(
                            file.id,
                            "disponivel",
                            String(form.get("reason") ?? ""),
                          );
                          event.currentTarget.reset();
                        }}
                      >
                        <label>
                          Motivo da liberação
                          <input
                            defaultValue="Arquivo revisado e validado pela Defesa Civil"
                            maxLength={500}
                            minLength={3}
                            name="reason"
                            required
                          />
                        </label>
                        <button disabled={busy} type="submit">
                          Marcar disponível
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void reviewFile(
                              file.id,
                              "bloqueado",
                              "Arquivo bloqueado após revisão.",
                            )
                          }
                          type="button"
                        >
                          Bloquear
                        </button>
                      </form>
                    ) : file.status === "disponivel" ? (
                      <a
                        className="dashboard-button dashboard-button-secondary"
                        href={`/api/interno/arquivos/${encodeURIComponent(file.id)}`}
                      >
                        <DashboardIcon name="download" size={16} />
                        Baixar arquivo
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DashboardCard>
      )}

      {/* ETAPA 4: SOLICITAÇÃO E EMISSÃO DE LAUDO */}
      {activeStage === "laudo" && (canIssue || canManage) && (
        <DashboardCard
          className="protocol-operation-card"
          labelledBy="protocol-reports-title"
        >
          <DashboardSectionHeading
            id="protocol-reports-title"
            title="Etapa 4 · Solicitação e Emissão de Laudo Oficial"
          />

          {/* Checklist visual dos 3 pré-requisitos para emitir laudo */}
          <section
            aria-label="Checklist de pré-requisitos para emissão de laudo"
            className="protocol-prereq-checklist"
          >
            <h3>Pré-requisitos para emitir o laudo</h3>
            <ul>
              <li className={approvedRequests.length > 0 ? "is-ok" : "is-pending"}>
                <span>
                  {approvedRequests.length > 0 ? "✓" : "○"}{" "}
                  <strong>1. Solicitação deferida</strong> —{" "}
                  {approvedRequests.length > 0
                    ? `${approvedRequests.length} solicitação(ões) pronta(s)`
                    : data.requests.length > 0
                      ? "Defira a solicitação pendente logo abaixo"
                      : "Nenhuma solicitação de laudo registrada neste protocolo"}
                </span>
              </li>
              <li className={doneInspections.length > 0 ? "is-ok" : "is-pending"}>
                <span>
                  {doneInspections.length > 0 ? "✓" : "○"}{" "}
                  <strong>2. Vistoria realizada</strong> —{" "}
                  {doneInspections.length > 0
                    ? `${doneInspections.length} vistoria(s) concluída(s)`
                    : "Conclua uma vistoria em campo"}
                </span>
                {doneInspections.length === 0 && canInspect && (
                  <button
                    className="protocol-inline-jump"
                    onClick={() => setActiveStage("inspection")}
                    type="button"
                  >
                    Ir para Etapa 2 →
                  </button>
                )}
              </li>
              <li className={readyFiles.length > 0 ? "is-ok" : "is-pending"}>
                <span>
                  {readyFiles.length > 0 ? "✓" : "○"}{" "}
                  <strong>3. Arquivo revisado e disponível</strong> —{" "}
                  {readyFiles.length > 0
                    ? `${readyFiles.length} arquivo(s) pronto(s)`
                    : quarantineFiles.length > 0
                      ? `${quarantineFiles.length} arquivo(s) aguardando revisão`
                      : "Envie o PDF do laudo na Etapa 3"}
                </span>
                {readyFiles.length === 0 && (
                  <button
                    className="protocol-inline-jump"
                    onClick={() => setActiveStage("files")}
                    type="button"
                  >
                    Ir para Etapa 3 →
                  </button>
                )}
              </li>
            </ul>
          </section>

          {/* Laudos já emitidos */}
          {data.documents.length > 0 && (
            <div className="protocol-stage-subsection">
              <h3>Laudos emitidos ({data.documents.length})</h3>
              <ul className="protocol-operation-list">
                {data.documents.map((document) => (
                  <li key={document.id}>
                    <span>
                      <div className="protocol-item-title-row">
                        <strong>
                          Laudo {document.number} · versão {document.version}
                        </strong>
                        <StatusBadge variant="success">Emitido</StatusBadge>
                      </div>
                      <span>Emitido em {localDateTime(document.issuedAt)}</span>
                    </span>
                    <a
                      className="dashboard-button dashboard-button-secondary"
                      href={`/api/interno/arquivos/${encodeURIComponent(document.fileId)}`}
                    >
                      <DashboardIcon name="download" size={16} />
                      Baixar PDF oficial
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Análise / deferimento das solicitações de laudo */}
          <div className="protocol-stage-subsection">
            <h3>Solicitações de laudo ({data.requests.length})</h3>
            {data.requests.length === 0 ? (
              <p className="protocol-empty-message">
                Nenhuma solicitação de laudo vinculada a este protocolo.
              </p>
            ) : (
              <ul className="protocol-operation-list">
                {data.requests.map((req) => (
                  <li key={req.id}>
                    <span>
                      <div className="protocol-item-title-row">
                        <strong>Solicitação #{req.id.slice(0, 8)}</strong>
                        <StatusBadge variant={statusBadgeVariant(req.status)}>
                          {workflowStatus(req.status)}
                        </StatusBadge>
                      </div>
                      <span>
                        {req.purpose}
                        {req.decisionReason
                          ? ` · Decisão: ${req.decisionReason}`
                          : ""}
                      </span>
                    </span>
                    {["solicitada", "em_analise"].includes(req.status) && (
                      <form
                        onSubmit={(event) =>
                          submitJsonForm(event, "request.decide", "reports")
                        }
                      >
                        <input name="requestId" type="hidden" value={req.id} />
                        <label
                          className="sr-only"
                          htmlFor={`req-decision-${req.id}`}
                        >
                          Decisão da solicitação
                        </label>
                        <select
                          defaultValue="deferida"
                          id={`req-decision-${req.id}`}
                          name="decision"
                        >
                          <option value="deferida">Deferir</option>
                          <option value="em_analise">Em análise</option>
                          <option value="indeferida">Indeferir</option>
                        </select>
                        <label
                          className="sr-only"
                          htmlFor={`req-reason-${req.id}`}
                        >
                          Justificativa da decisão
                        </label>
                        <input
                          id={`req-reason-${req.id}`}
                          maxLength={500}
                          minLength={3}
                          name="reason"
                          placeholder="Justificativa da decisão"
                          required
                        />
                        <button disabled={busy} type="submit">
                          Salvar decisão
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Formulário de emissão oficial do laudo */}
          {canIssue && (
            <div className="protocol-stage-subsection">
              <h3>Emitir novo laudo</h3>
              {!canEmitNow ? (
                <p className="protocol-empty-message">
                  Complete os 3 itens do checklist acima para liberar a emissão do
                  laudo oficial.
                </p>
              ) : (
                <form
                  className="protocol-operation-form"
                  onSubmit={(event) => submitJsonForm(event, "issue", "reports")}
                >
                  <label>
                    Solicitação deferida/atendida
                    <select
                      defaultValue={approvedRequests[0]?.id ?? ""}
                      name="requestId"
                      required
                    >
                      <option disabled value="">
                        Selecione uma solicitação
                      </option>
                      {approvedRequests.map((request) => (
                        <option key={request.id} value={request.id}>
                          {workflowStatus(request.status)} ·{" "}
                          {request.purpose.slice(0, 60)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Vistoria realizada
                    <select
                      defaultValue={doneInspections[0]?.id ?? ""}
                      name="inspectionId"
                      required
                    >
                      <option disabled value="">
                        Selecione uma vistoria
                      </option>
                      {doneInspections.map((inspection) => (
                        <option key={inspection.id} value={inspection.id}>
                          Realizada em{" "}
                          {localDateTime(
                            inspection.performedAt ?? inspection.scheduledAt,
                          )}{" "}
                          · {inspection.id.slice(0, 8)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Arquivo revisado
                    <select
                      defaultValue={readyFiles[0]?.id ?? ""}
                      name="fileId"
                      required
                    >
                      <option disabled value="">
                        Selecione o arquivo do laudo
                      </option>
                      {readyFiles.map((file) => (
                        <option key={file.id} value={file.id}>
                          {file.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Número institucional do laudo
                    <input
                      maxLength={80}
                      minLength={2}
                      name="number"
                      placeholder="Ex.: LAU-2026-0003"
                      required
                    />
                  </label>
                  <label>
                    Motivo da emissão (auditoria)
                    <input
                      defaultValue="Emissão de laudo técnico após vistoria realizada"
                      maxLength={500}
                      minLength={3}
                      name="reason"
                      required
                    />
                  </label>
                  <button disabled={busy} type="submit">
                    Emitir laudo oficial
                  </button>
                </form>
              )}
            </div>
          )}
        </DashboardCard>
      )}
    </div>
  );
}
