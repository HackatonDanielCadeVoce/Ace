"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { ProtocolOperationsData } from "@/lib/protocol-operations-contracts";

import {
  DashboardCard,
  DashboardSectionHeading,
} from "../ui";

interface ProtocolOperationsPanelProps {
  canManage: boolean;
  canInspect: boolean;
  canIssue: boolean;
  protocolNumber: string;
  simulation: boolean;
}

function localDateTime(value: string | null): string {
  if (!value) return "Sem prazo";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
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
    recebido: "Recebido",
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

export function ProtocolOperationsPanel({
  canManage,
  canInspect,
  canIssue,
  protocolNumber,
  simulation,
}: ProtocolOperationsPanelProps) {
  const router = useRouter();
  const [data, setData] = useState<ProtocolOperationsData | null>(null);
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
        "error" in payload ? payload.error : "Não foi possível carregar as operações.",
      );
    }
    setData(payload as ProtocolOperationsData);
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
      setMessage("Alteração registrada.");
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
      setMessage("Arquivo recebido em quarentena para revisão.");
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

  if (!canManage && !canInspect && !canIssue) return null;

  if (simulation) {
    return (
      <p className="protocol-empty-message" role="status">
        Comandos e arquivos estão desabilitados no modo de simulação.
      </p>
    );
  }

  return (
    <div className="protocol-operations">
      {error && <p className="protocol-operation-error" role="alert">{error}</p>}
      {message && <p className="protocol-operation-success" role="status">{message}</p>}
      {!data && !error && <p role="status">Carregando operações do protocolo…</p>}

      {data && canManage && (
        <DashboardCard
          className="protocol-operation-card"
          labelledBy="protocol-workflow-title"
        >
          <DashboardSectionHeading id="protocol-workflow-title" title="Workflow do protocolo" />
          <form
            className="protocol-operation-form"
            onSubmit={(event) => submitJsonForm(event, "status")}
          >
            <label>
              Situação
              <select defaultValue={data.status} name="status">
                <option value="aberto">Aberto</option>
                <option value="em_analise">Em análise</option>
                <option value="em_execucao">Em execução</option>
                <option value="suspenso">Suspenso</option>
                <option value="encerrado">Encerrado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </label>
            <label>
              Motivo (obrigatório para encerrar, cancelar ou reabrir)
              <input maxLength={500} name="reason" />
            </label>
            <button disabled={busy || !data} type="submit">Atualizar situação</button>
          </form>

          <form
            className="protocol-operation-form"
            onSubmit={(event) => submitJsonForm(event, "assign")}
          >
            <label>
              Responsável do protocolo
              <select defaultValue="" name="responsibleId">
                <option value="">Sem responsável</option>
                {data.options.users.map((user) => (
                  <option key={user.id} value={user.id}>{user.name}</option>
                ))}
              </select>
            </label>
            <button disabled={busy || !data} type="submit">Atribuir</button>
          </form>

          <form
            className="protocol-operation-form"
            onSubmit={(event) => submitJsonForm(event, "task.create")}
          >
            <label>
              Nova tarefa
              <input maxLength={1000} minLength={3} name="description" required />
            </label>
            <label>
              Pessoa responsável
              <select defaultValue="" name="responsibleId">
                <option value="">Não atribuída</option>
                {data.options.users.map((user) => (
                  <option key={user.id} value={user.id}>{user.name}</option>
                ))}
              </select>
            </label>
            <label>
              Equipe
              <select defaultValue="" name="teamId">
                <option value="">Nenhuma</option>
                {data.options.teams.map((team) => (
                  <option key={team.id} value={team.id}>{team.name}</option>
                ))}
              </select>
            </label>
            <label>
              Prazo
              <input name="dueAt" type="datetime-local" />
            </label>
            <button disabled={busy || !data} type="submit">Criar tarefa</button>
          </form>
          <ul className="protocol-operation-list">
            {data.tasks.map((task) => (
              <li key={task.id}>
                <span>
                  <strong>Tarefa · {workflowStatus(task.status)}</strong>
                  <span>{task.assignee ?? "Sem responsável"} · prazo: {localDateTime(task.dueAt)}</span>
                </span>
                {!["concluida", "cancelada"].includes(task.status) && (
                  <form onSubmit={(event) => submitJsonForm(event, "task.transition")}>
                    <input name="taskId" type="hidden" value={task.id} />
                    <input name="itemUpdatedAt" type="hidden" value={task.updatedAt} />
                    <label className="sr-only" htmlFor={`task-status-${task.id}`}>Nova situação da tarefa</label>
                    <select id={`task-status-${task.id}`} name="status">
                      <option value="em_execucao">Em execução</option>
                      <option value="concluida">Concluída</option>
                      <option value="cancelada">Cancelada</option>
                    </select>
                    <label className="sr-only" htmlFor={`task-result-${task.id}`}>Resultado</label>
                    <input id={`task-result-${task.id}`} maxLength={1000} name="result" placeholder="Resultado ao finalizar" />
                    <button disabled={busy} type="submit">Salvar</button>
                  </form>
                )}
              </li>
            ))}
          </ul>

          <form
            className="protocol-operation-form"
            onSubmit={(event) => submitJsonForm(event, "forward.create")}
          >
            <label>
              Encaminhar para
              <select name="organizationId" required defaultValue="">
                <option disabled value="">Selecione um órgão</option>
                {data.options.organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>{organization.name}</option>
                ))}
              </select>
            </label>
            <label>
              Motivo
              <input maxLength={1000} minLength={3} name="reason" required />
            </label>
            <label>
              Prazo
              <input name="dueAt" type="datetime-local" />
            </label>
            <button disabled={busy || !data} type="submit">Encaminhar</button>
          </form>
          <ul className="protocol-operation-list">
            {data.forwards.map((forward) => (
              <li key={forward.id}>
                <span>
                  <strong>{forward.organization} · {workflowStatus(forward.status)}</strong>
                  <span>Prazo: {localDateTime(forward.dueAt)}</span>
                </span>
                {!["concluido", "cancelado"].includes(forward.status) && (
                  <form onSubmit={(event) => submitJsonForm(event, "forward.transition")}>
                    <input name="forwardId" type="hidden" value={forward.id} />
                    <input name="itemUpdatedAt" type="hidden" value={forward.updatedAt} />
                    <label className="sr-only" htmlFor={`forward-status-${forward.id}`}>Nova situação do encaminhamento</label>
                    <select id={`forward-status-${forward.id}`} name="status">
                      <option value="recebido">Recebido</option>
                      <option value="em_execucao">Em execução</option>
                      <option value="concluido">Concluído</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                    <label className="sr-only" htmlFor={`forward-result-${forward.id}`}>Resultado</label>
                    <input id={`forward-result-${forward.id}`} maxLength={1000} name="result" placeholder="Resultado ao finalizar" />
                    <button disabled={busy} type="submit">Salvar</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </DashboardCard>
      )}

      {data && canInspect && (
        <DashboardCard
          className="protocol-operation-card"
          labelledBy="protocol-inspections-title"
        >
          <DashboardSectionHeading id="protocol-inspections-title" title="Vistorias e arquivos" />
          <form
            className="protocol-operation-form"
            onSubmit={(event) => submitJsonForm(event, "schedule", "inspections")}
          >
            <input name="action" type="hidden" value="schedule" />
            <label>
              Imóvel vinculado
              <select name="propertyId" required defaultValue="">
                <option disabled value="">Selecione um imóvel</option>
                {data.options.properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.neighborhood} · {property.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Equipe
              <select name="teamId" required defaultValue="">
                <option disabled value="">Selecione uma equipe</option>
                {data.options.teams.map((team) => (
                  <option key={team.id} value={team.id}>{team.name}</option>
                ))}
              </select>
            </label>
            <label>
              Data e hora
              <input name="scheduledAt" required type="datetime-local" />
            </label>
            <label>
              Motivo do agendamento
              <input maxLength={500} minLength={3} name="reason" required />
            </label>
            <button disabled={busy || !data} type="submit">Agendar vistoria</button>
          </form>

          <ul className="protocol-operation-list">
            {data.inspections.map((inspection) => (
              <li key={inspection.id}>
                <span>
                  <strong>Vistoria · {workflowStatus(inspection.status)}</strong>
                  <span>
                    {inspection.team ?? "Sem equipe"} · {localDateTime(inspection.scheduledAt)}
                  </span>
                </span>
                {inspection.status === "agendada" && (
                  <div className="protocol-operation-inspection-actions">
                    <form onSubmit={(event) => submitJsonForm(event, "complete", "inspections")}>
                      <input name="action" type="hidden" value="complete" />
                      <input name="inspectionId" type="hidden" value={inspection.id} />
                      <input name="itemUpdatedAt" type="hidden" value={inspection.updatedAt} />
                      <label>
                        Conclusões
                        <textarea maxLength={5000} minLength={10} name="conclusions" required />
                      </label>
                      <label>
                        Recomendações
                        <textarea maxLength={5000} minLength={10} name="recommendations" required />
                      </label>
                      <label>
                        Motivo do registro
                        <input maxLength={500} minLength={3} name="reason" required />
                      </label>
                      <button disabled={busy} type="submit">Registrar vistoria realizada</button>
                    </form>
                    <form onSubmit={(event) => submitJsonForm(event, "cancel", "inspections")}>
                      <input name="action" type="hidden" value="cancel" />
                      <input name="inspectionId" type="hidden" value={inspection.id} />
                      <input name="itemUpdatedAt" type="hidden" value={inspection.updatedAt} />
                      <label>
                        Motivo do cancelamento
                        <input maxLength={500} minLength={3} name="reason" required />
                      </label>
                      <button disabled={busy} type="submit">Cancelar vistoria</button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {data.inspections.some((inspection) =>
            ["agendada", "realizada"].includes(inspection.status),
          ) && (
            <form className="protocol-operation-form" onSubmit={uploadFile}>
              <label>
                Vistoria para anexar
                <select name="inspectionId" required defaultValue="">
                  <option disabled value="">Selecione uma vistoria</option>
                  {data.inspections
                    .filter((inspection) => ["agendada", "realizada"].includes(inspection.status))
                    .map((inspection) => (
                      <option key={inspection.id} value={inspection.id}>
                        {workflowStatus(inspection.status)} · {inspection.id.slice(0, 8)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Arquivo (PDF, JPEG ou PNG · até 10 MB)
                <input accept="application/pdf,image/jpeg,image/png" name="file" required type="file" />
              </label>
              <button disabled={busy} type="submit">Enviar para quarentena</button>
            </form>
          )}
        </DashboardCard>
      )}

      {data && canIssue && (
        <DashboardCard
          className="protocol-operation-card"
          labelledBy="protocol-reports-title"
        >
          <DashboardSectionHeading id="protocol-reports-title" title="Solicitações e laudos" />
          {data.files.some((file) => file.status === "recebido") && (
            <div className="protocol-operation-list">
              {data.files.filter((file) => file.status === "recebido").map((file) => (
                <form
                  className="protocol-file-review"
                  key={file.id}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    void reviewFile(file.id, "disponivel", String(form.get("reason") ?? ""));
                    event.currentTarget.reset();
                  }}
                >
                  <span>{file.name} · quarentena</span>
                  <label>
                    Motivo da revisão segura
                    <input maxLength={500} minLength={3} name="reason" required />
                  </label>
                  <button disabled={busy} type="submit">Marcar disponível</button>
                  <button
                    disabled={busy}
                    onClick={() => reviewFile(file.id, "bloqueado", "Arquivo bloqueado após revisão.")}
                    type="button"
                  >
                    Bloquear
                  </button>
                </form>
              ))}
            </div>
          )}
          {data.documents.map((document) => (
            <p className="protocol-document-row" key={document.id}>
              Laudo {document.number} · versão {document.version} ·{" "}
              {localDateTime(document.issuedAt)} ·{" "}
              <a href={`/api/interno/arquivos/${document.fileId}`}>Baixar arquivo</a>
            </p>
          ))}
          <form
            className="protocol-operation-form"
            onSubmit={(event) => submitJsonForm(event, "issue", "reports")}
          >
            <label>
              Solicitação deferida/atendida
              <select name="requestId" required defaultValue="">
                <option disabled value="">Selecione uma solicitação</option>
                {data.requests
                  .filter((request) => ["deferida", "atendida"].includes(request.status))
                  .map((request) => (
                    <option key={request.id} value={request.id}>
                      {workflowStatus(request.status)} · {request.id.slice(0, 8)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Vistoria realizada
              <select name="inspectionId" required defaultValue="">
                <option disabled value="">Selecione uma vistoria</option>
                {data.inspections
                  .filter((inspection) => inspection.status === "realizada")
                  .map((inspection) => (
                    <option key={inspection.id} value={inspection.id}>
                      {inspection.team ?? "Equipe"} · {inspection.id.slice(0, 8)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Arquivo revisado
              <select name="fileId" required defaultValue="">
                <option disabled value="">Selecione o arquivo do laudo</option>
                {data.files
                  .filter((file) => file.status === "disponivel")
                  .map((file) => (
                    <option key={file.id} value={file.id}>{file.name}</option>
                  ))}
              </select>
            </label>
            <label>
              Número institucional do laudo
              <input maxLength={80} minLength={2} name="number" required />
            </label>
            <label>
              Motivo da emissão
              <input maxLength={500} minLength={3} name="reason" required />
            </label>
            <button disabled={busy || !data} type="submit">Emitir laudo</button>
          </form>
        </DashboardCard>
      )}
    </div>
  );
}
