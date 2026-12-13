import "server-only";

import type { PoolClient } from "pg";

import type { Operator } from "@/lib/operator-auth";
import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";

export class ResourceOperationsError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 422,
  ) {
    super(message);
    this.name = "ResourceOperationsError";
  }
}

interface ResourceItemInput {
  materialId: string;
  quantity: string;
}

interface DeliveryItemInput {
  materialId: string;
  planned: string;
  delivered: string;
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseUuid(value: unknown): string {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new ResourceOperationsError("Identificador inválido.", 400);
  }
  return value;
}

function parseOptionalUuid(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  return parseUuid(value);
}

function parseTimestamp(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new ResourceOperationsError("Data e hora inválidas.", 400);
  }
  return new Date(value).toISOString();
}

function parseExpectedUpdatedAt(value: unknown): string {
  return parseTimestamp(value);
}

function requiredText(value: unknown, minLength: number, maxLength: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length < minLength ||
    value.length > maxLength
  ) {
    throw new ResourceOperationsError("Preencha os campos obrigatórios.", 400);
  }
  return value.trim();
}

function optionalText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function parseQuantity(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^(?:0|[1-9]\d{0,14})(?:\.\d{1,3})?$/.test(value) ||
    Number(value) <= 0
  ) {
    throw new ResourceOperationsError("Quantidade inválida.", 400);
  }
  return value;
}

function parseDeliveredQuantity(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^(?:0|[1-9]\d{0,14})(?:\.\d{1,3})?$/.test(value)
  ) {
    throw new ResourceOperationsError("Quantidade entregue inválida.", 400);
  }
  return value;
}

function parseResourceItems(value: unknown): ResourceItemInput[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 30) {
    throw new ResourceOperationsError(
      "Informe entre um e trinta itens.",
      400,
    );
  }
  const items = value.map((item) => {
    if (!isRecord(item)) {
      throw new ResourceOperationsError("Item de estoque inválido.", 400);
    }
    return {
      materialId: parseUuid(item.materialId),
      quantity: parseQuantity(item.quantity),
    };
  });
  if (new Set(items.map((item) => item.materialId)).size !== items.length) {
    throw new ResourceOperationsError(
      "Cada material deve aparecer uma única vez por operação.",
      400,
    );
  }
  return items;
}

function parseDeliveredItems(value: unknown): ResourceItemInput[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 30) {
    throw new ResourceOperationsError(
      "Informe entre um e trinta itens entregues.",
      400,
    );
  }
  const items = value.map((item) => {
    if (!isRecord(item)) {
      throw new ResourceOperationsError("Item de entrega inválido.", 400);
    }
    return {
      materialId: parseUuid(item.materialId),
      quantity: parseDeliveredQuantity(item.quantity),
    };
  });
  if (new Set(items.map((item) => item.materialId)).size !== items.length) {
    throw new ResourceOperationsError(
      "Cada material deve aparecer uma única vez por operação.",
      400,
    );
  }
  return items;
}

function parseDeliveryItems(value: unknown): DeliveryItemInput[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 30) {
    throw new ResourceOperationsError(
      "Informe entre um e trinta materiais planejados.",
      400,
    );
  }
  const items = value.map((item) => {
    if (!isRecord(item)) {
      throw new ResourceOperationsError("Item de entrega inválido.", 400);
    }
    return {
      materialId: parseUuid(item.materialId),
      planned: parseQuantity(item.planned),
      delivered:
        item.delivered === undefined || item.delivered === null || item.delivered === ""
          ? "0"
          : parseDeliveredQuantity(item.delivered),
    };
  });
  if (new Set(items.map((item) => item.materialId)).size !== items.length) {
    throw new ResourceOperationsError(
      "Cada material deve aparecer uma única vez por entrega.",
      400,
    );
  }
  if (items.some((item) => Number(item.delivered) > Number(item.planned))) {
    throw new ResourceOperationsError(
      "A quantidade entregue não pode superar a planejada.",
      400,
    );
  }
  return items;
}

function requireStockPermission(operator: Operator): void {
  if (!operator.permissionCodes.includes("estoque.gerenciar")) {
    throw new ResourceOperationsError(
      "A permissão estoque.gerenciar é necessária.",
      403,
    );
  }
  if (operator.simulation) {
    throw new ResourceOperationsError(
      "As operações de estoque estão desabilitadas na sessão de simulação.",
      403,
    );
  }
}

function requireDeliveryPermission(operator: Operator): void {
  if (!operator.permissionCodes.includes("entrega.gerenciar")) {
    throw new ResourceOperationsError(
      "A permissão entrega.gerenciar é necessária.",
      403,
    );
  }
  if (operator.simulation) {
    throw new ResourceOperationsError(
      "As operações de entrega estão desabilitadas na sessão de simulação.",
      403,
    );
  }
}

function mapDatabaseError(error: unknown): ResourceOperationsError | null {
  if (!isRecord(error) || typeof error.code !== "string") return null;
  if (error.code === "23514" && typeof error.message === "string") {
    if (error.message.includes("Saldo de estoque insuficiente")) {
      return new ResourceOperationsError(
        "Saldo insuficiente para concluir a operação.",
        409,
      );
    }
    if (error.message.includes("fracionada")) {
      return new ResourceOperationsError(
        "Este material aceita somente quantidades inteiras.",
        422,
      );
    }
    if (error.message.includes("devolução")) {
      return new ResourceOperationsError(
        "A devolução supera a quantidade entregue ou não corresponde a ela.",
        409,
      );
    }
  }
  if (["40001", "40P01", "23505", "23503", "23514"].includes(error.code)) {
    return new ResourceOperationsError(
      "O estado ou os dados mudaram. Atualize a tela e tente novamente.",
      409,
    );
  }
  return null;
}

async function loadInventory(client: PoolClient, organizationId: string) {
  const [materials, deposits, suppliers] = await Promise.all([
    client.query<{
      id: string;
      code: string;
      name: string;
      unit: string;
      fractional: boolean;
      deposit_id: string;
      deposit: string;
      balance: string;
    }>(
      `SELECT material.id, material.codigo AS code, material.nome AS name,
              material.unidade AS unit, material.fracionavel AS fractional,
              deposit.id AS deposit_id, deposit.nome AS deposit,
              (COALESCE(balance.saldo, 0)-COALESCE(reservation.quantidade,0))::text AS balance,
              COALESCE(reservation.quantidade,0)::text AS reserved,COALESCE(balance.saldo,0)::text AS physical
       FROM dc.material material
       CROSS JOIN dc.deposito deposit
       LEFT JOIN dc.saldo_estoque balance
         ON balance.material_id = material.id
        AND balance.deposito_id = deposit.id
       LEFT JOIN dc.reserva_remessa reservation ON reservation.deposito_id=deposit.id AND reservation.material_id=material.id
       WHERE material.ativo
         AND deposit.ativo
         AND deposit.orgao_id = $1
       ORDER BY material.nome, deposit.nome`,
      [organizationId],
    ),
    client.query<{ id: string; name: string }>(
      `SELECT id, nome AS name
       FROM dc.deposito
       WHERE ativo AND orgao_id = $1
       ORDER BY nome`,
      [organizationId],
    ),
    client.query<{ id: string; name: string }>(
      `SELECT id, nome AS name
       FROM dc.fornecedor
       WHERE ativo
       ORDER BY nome`,
    ),
  ]);
  return {
    materials: materials.rows,
    deposits: deposits.rows,
    suppliers: suppliers.rows,
  };
}

export async function getStockOperationsData(operator: Operator) {
  if (!operator.permissionCodes.includes("estoque.gerenciar")) {
    throw new ResourceOperationsError(
      "A permissão estoque.gerenciar é necessária.",
      403,
    );
  }
  if (operator.simulation) {
    return {
      simulated: true,
      materials: [],
      deposits: [],
      suppliers: [],
    };
  }
  return withReadOnlyTransaction({ userId: operator.id }, (client) =>
    loadInventory(client, operator.organizationId).then((data) => ({
      simulated: false,
      ...data,
    })),
  );
}

export async function getDeliveryOperationsData(operator: Operator) {
  requireDeliveryPermission(operator);
  if (operator.simulation) {
    return {
      simulated: true,
      materials: [],
      deposits: [],
      suppliers: [],
      families: [],
      recipients: [],
      deliveries: [],
      teams: [],
      organizations: [],
    };
  }

  return withReadOnlyTransaction({ userId: operator.id }, async (client) => {
    const inventory = await loadInventory(client, operator.organizationId);
    const values = [operator.organizationId, operator.id];
    const scopedProtocol = `(
      responsible.orgao_id = $1
      OR EXISTS (
        SELECT 1 FROM dc.encaminhamento forwarding
        WHERE forwarding.protocolo_id = protocol.id
          AND forwarding.orgao_id = $1
      )
      OR EXISTS (
        SELECT 1
        FROM dc.tarefa_atendimento task
        LEFT JOIN dc.equipe team ON team.id = task.equipe_id
        WHERE task.protocolo_id = protocol.id
          AND (
            task.responsavel_id = $2
            OR (team.orgao_id = $1 AND team.ativo)
          )
      )
    )`;
    const [
      families,
      recipients,
      deliveryRows,
      teams,
      organizations,
      allSuppliers,
    ] = await Promise.all([
      client.query<{
        id: string;
        protocol_id: string;
        protocol_number: string;
        neighborhood: string | null;
      }>(
        `SELECT family_occurrence.id, protocol.id AS protocol_id,
                protocol.numero AS protocol_number, location.bairro AS neighborhood
         FROM dc.familia_ocorrencia family_occurrence
         JOIN dc.protocolo protocol
           ON protocol.ocorrencia_id = family_occurrence.ocorrencia_id
         LEFT JOIN dc.usuario_interno responsible
           ON responsible.id = protocol.responsavel_id
         JOIN dc.ocorrencia occurrence ON occurrence.id = protocol.ocorrencia_id
         LEFT JOIN dc.imovel property ON property.id = occurrence.imovel_id
         LEFT JOIN dc.local location
           ON location.id = COALESCE(property.local_id, occurrence.local_id)
         WHERE protocol.situacao NOT IN ('encerrado', 'cancelado')
           AND ${scopedProtocol}
         ORDER BY protocol.numero, location.bairro, family_occurrence.id`,
        values,
      ),
      client.query<{
        family_occurrence_id: string;
        id: string;
        name: string;
      }>(
        `SELECT family_occurrence.id AS family_occurrence_id,
                person.id, person.nome AS name
         FROM dc.familia_ocorrencia family_occurrence
         JOIN dc.protocolo protocol
           ON protocol.ocorrencia_id = family_occurrence.ocorrencia_id
         LEFT JOIN dc.usuario_interno responsible
           ON responsible.id = protocol.responsavel_id
         JOIN dc.membro_familia member
           ON member.familia_id = family_occurrence.familia_id
          AND member.inicio <= CURRENT_DATE
          AND (member.fim IS NULL OR member.fim > CURRENT_DATE)
         JOIN dc.pessoa person ON person.id = member.pessoa_id
         WHERE protocol.situacao NOT IN ('encerrado', 'cancelado')
           AND ${scopedProtocol}
         ORDER BY family_occurrence.id, person.nome, person.id`,
        values,
      ),
      client.query<{
        id: string;
        family_occurrence_id: string;
        protocol_number: string;
        status: string;
        planned_at: Date | null;
        performed_at: Date | null;
        updated_at: Date;
        receipt_id: string | null;
        receipt_status: "recebido" | "disponivel" | null;
        receipt_name: string | null;
        remessa_state: string | null;
        recipient_id: string | null;
        recipient_name: string | null;
        return_deposit_id: string | null;
      }>(
        `SELECT delivery.id, delivery.familia_ocorrencia_id AS family_occurrence_id,
                protocol.numero AS protocol_number,
                delivery.situacao AS status, delivery.prevista_em AS planned_at,
                delivery.realizada_em AS performed_at,
                delivery.atualizado_em AS updated_at,
                delivery.comprovante_id AS receipt_id,
                receipt.situacao AS receipt_status,
                receipt.nome_original AS receipt_name,
                (SELECT r.estado FROM dc.remessa r WHERE r.entrega_id=delivery.id) AS remessa_state,
                delivery.recebedor_id AS recipient_id,
                recipient.nome AS recipient_name,
                outbound.origem_deposito_id AS return_deposit_id
         FROM dc.entrega delivery
         JOIN dc.protocolo protocol ON protocol.id = delivery.protocolo_id
         LEFT JOIN dc.usuario_interno responsible
           ON responsible.id = protocol.responsavel_id
         LEFT JOIN dc.arquivo receipt ON receipt.id = delivery.comprovante_id
         LEFT JOIN dc.pessoa recipient ON recipient.id = delivery.recebedor_id
         LEFT JOIN dc.movimentacao_estoque outbound
           ON outbound.id = delivery.movimentacao_saida_id
         WHERE ${scopedProtocol}
         ORDER BY delivery.criado_em DESC, delivery.id
         LIMIT 100`,
        values,
      ),
      client.query<{
        id: string;
        name: string;
        description: string | null;
        active: boolean;
      }>(
        `SELECT id, nome AS name, descricao AS description, ativo AS active
         FROM dc.equipe
         WHERE orgao_id = $1
         ORDER BY ativo DESC, nome`,
        [operator.organizationId],
      ),
      client.query<{
        id: string;
        name: string;
        sigla: string | null;
        type: string;
        contact: string | null;
        linked_protocols: number;
      }>(
        `SELECT
           organization.id,
           organization.nome AS name,
           organization.sigla,
           organization.tipo AS type,
           organization.contato AS contact,
           (
             SELECT count(DISTINCT forwarding.protocolo_id)::int
             FROM dc.encaminhamento forwarding
             WHERE forwarding.orgao_id = organization.id
           ) AS linked_protocols
         FROM dc.orgao organization
         WHERE organization.ativo
         ORDER BY organization.nome`,
      ),
      client.query<{
        id: string;
        name: string;
        document: string | null;
        contact: string | null;
        active: boolean;
      }>(
        `SELECT id, nome AS name, documento AS document, contato AS contact, ativo AS active
         FROM dc.fornecedor
         ORDER BY ativo DESC, nome`,
      ),
    ]);

    const familyRows = families.rows.map((family) => ({
      ...family,
      label: `${family.protocol_number} · Família ${family.id.slice(0, 8)}${
        family.neighborhood ? ` · ${family.neighborhood}` : ""
      }`,
    }));
    const familyById = new Map(
      familyRows.map((family) => [family.id, family]),
    );
    const deliveryIds = deliveryRows.rows.map((delivery) => delivery.id);
    const items =
      deliveryIds.length === 0
        ? { rows: [] as {
          delivery_id: string;
          id: string;
          material_id: string;
          material: string;
          unit: string;
          planned: string;
          delivered: string;
          returned: string;
        }[] }
        : await client.query<{
            delivery_id: string;
            id: string;
            material_id: string;
            material: string;
            unit: string;
            planned: string;
            delivered: string;
            returned: string;
          }>(
            `SELECT item.entrega_id AS delivery_id, item.id, item.material_id,
                    material.nome AS material, material.unidade AS unit,
                    item.quantidade_planejada::text AS planned,
                    item.quantidade_entregue::text AS delivered,
                    COALESCE(returns.quantity, 0)::text AS returned
             FROM dc.item_entrega item
             JOIN dc.material material ON material.id = item.material_id
             LEFT JOIN LATERAL (
               SELECT sum(stock_item.quantidade) AS quantity
               FROM dc.movimentacao_estoque movement
               JOIN dc.item_movimentacao stock_item
                 ON stock_item.movimentacao_id = movement.id
               WHERE movement.tipo = 'devolucao'
                 AND movement.entrega_devolucao_id = item.entrega_id
                 AND stock_item.material_id = item.material_id
             ) returns ON true
             WHERE item.entrega_id = ANY($1::uuid[])
             ORDER BY material.nome, item.id`,
            [deliveryIds],
          );
    const itemsByDelivery = new Map<string, typeof items.rows>();
    for (const item of items.rows) {
      const current = itemsByDelivery.get(item.delivery_id) ?? [];
      current.push(item);
      itemsByDelivery.set(item.delivery_id, current);
    }

    return {
      simulated: false,
      ...inventory,
      suppliers: allSuppliers.rows,
      families: familyRows,
      recipients: recipients.rows,
      teams: teams.rows,
      organizations: organizations.rows.map((org) => ({
        id: org.id,
        name: org.name,
        sigla: org.sigla,
        type: org.type,
        contact: org.contact,
        linkedProtocolsCount: org.linked_protocols,
      })),
      deliveries: deliveryRows.rows.map((delivery) => {
        const family = familyById.get(delivery.family_occurrence_id);
        return {
          id: delivery.id,
          familyOccurrenceId: delivery.family_occurrence_id,
          remessaState: delivery.remessa_state,
          familyName: family?.label ?? delivery.protocol_number,
          protocolNumber: delivery.protocol_number,
          status: delivery.status,
          plannedAt: delivery.planned_at?.toISOString() ?? null,
          performedAt: delivery.performed_at?.toISOString() ?? null,
          updatedAt: delivery.updated_at.toISOString(),
          returnDepositId: delivery.return_deposit_id,
          receipt: delivery.receipt_id && delivery.receipt_status
            ? {
                id: delivery.receipt_id,
                status: delivery.receipt_status,
                originalName: delivery.receipt_name ?? "Comprovante",
              }
            : null,
          recipientId: delivery.recipient_id,
          recipientName: delivery.recipient_name,
          items: (itemsByDelivery.get(delivery.id) ?? []).map((item) => ({
            id: item.id,
            materialId: item.material_id,
            name: item.material,
            unit: item.unit,
            planned: Number(item.planned),
            delivered: Number(item.delivered),
            returned: Number(item.returned),
          })),
        };
      }),
    };
  });
}

async function ensureActiveMaterial(
  client: PoolClient,
  materialId: string,
): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM dc.material WHERE id = $1 AND ativo`,
    [materialId],
  );
  if (!result.rowCount) {
    throw new ResourceOperationsError("Material inativo ou inexistente.", 422);
  }
}

async function ensureOrganizationDeposit(
  client: PoolClient,
  depositId: string,
  organizationId: string,
): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM dc.deposito
     WHERE id = $1 AND orgao_id = $2 AND ativo`,
    [depositId, organizationId],
  );
  if (!result.rowCount) {
    throw new ResourceOperationsError(
      "Depósito inativo ou fora do órgão autorizado.",
      422,
    );
  }
}

export async function ensureScopedProtocol(
  client: PoolClient,
  operator: Operator,
  protocolId: string,
  lock: boolean,
  includeTerminal = false,
): Promise<{ id: string; occurrence_id: string }> {
  const result = await client.query<{ id: string; occurrence_id: string }>(
    `SELECT protocol.id, protocol.ocorrencia_id AS occurrence_id
     FROM dc.protocolo protocol
     LEFT JOIN dc.usuario_interno responsible
       ON responsible.id = protocol.responsavel_id
     WHERE protocol.id = $1
       AND ($4::boolean OR protocol.situacao NOT IN ('encerrado', 'cancelado'))
       AND (
         responsible.orgao_id = $2
         OR EXISTS (
           SELECT 1 FROM dc.encaminhamento forwarding
           WHERE forwarding.protocolo_id = protocol.id
             AND forwarding.orgao_id = $2
         )
         OR EXISTS (
           SELECT 1 FROM dc.tarefa_atendimento task
           LEFT JOIN dc.equipe team ON team.id = task.equipe_id
           WHERE task.protocolo_id = protocol.id
             AND (
               task.responsavel_id = $3
               OR (team.orgao_id = $2 AND team.ativo)
             )
         )
       )
     ${lock ? "FOR UPDATE OF protocol" : ""}`,
    [protocolId, operator.organizationId, operator.id, includeTerminal],
  );
  const protocol = result.rows[0];
  if (!protocol) {
    throw new ResourceOperationsError(
      "Protocolo não encontrado ou fora do escopo autorizado.",
      404,
    );
  }
  return protocol;
}

async function recordMovement(
  client: PoolClient,
  operator: Operator,
  input: {
    type: "entrada" | "saida" | "transferencia" | "devolucao";
    sourceDepositId: string | null;
    destinationDepositId: string | null;
    supplierId: string | null;
    deliveryId: string | null;
    reason: string;
    items: ResourceItemInput[];
  },
): Promise<string> {
  const movement = await client.query<{ id: string }>(
    `INSERT INTO dc.movimentacao_estoque
       (tipo, origem_deposito_id, destino_deposito_id, fornecedor_id,
        responsavel_id, efetivada_em, motivo, entrega_devolucao_id)
     VALUES ($1, $2, $3, $4, $5, clock_timestamp(), $6, $7)
     RETURNING id`,
    [
      input.type,
      input.sourceDepositId,
      input.destinationDepositId,
      input.supplierId,
      operator.id,
      input.reason,
      input.deliveryId,
    ],
  );
  for (const item of input.items) {
    await client.query(
      `INSERT INTO dc.item_movimentacao
         (movimentacao_id, material_id, quantidade)
       VALUES ($1, $2, $3)`,
      [movement.rows[0].id, item.materialId, item.quantity],
    );
  }
  return movement.rows[0].id;
}

async function executeStockAction(
  client: PoolClient,
  operator: Operator,
  input: Record<string, unknown>,
): Promise<{ id?: string }> {
  const action = input.action;
  if (action === "material.create") {
    const code = requiredText(input.code, 1, 50);
    const name = requiredText(input.name, 1, 120);
    const unit = requiredText(input.unit, 1, 30);
    if (typeof input.fractional !== "boolean") {
      throw new ResourceOperationsError("Informe se o material é fracionável.", 400);
    }
    const result = await client.query<{ id: string }>(
      `INSERT INTO dc.material (codigo, nome, unidade, fracionavel)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [code, name, unit, input.fractional],
    );
    return { id: result.rows[0].id };
  }

  const reason = requiredText(input.reason, 3, 500);
  if (action === "stock.entry") {
    const destinationDepositId = parseUuid(input.depositId);
    const supplierId = parseOptionalUuid(input.supplierId);
    const items = parseResourceItems(input.items);
    await ensureOrganizationDeposit(
      client,
      destinationDepositId,
      operator.organizationId,
    );
    for (const item of items) await ensureActiveMaterial(client, item.materialId);
    if (supplierId) {
      const supplier = await client.query(
        `SELECT 1 FROM dc.fornecedor WHERE id = $1 AND ativo`,
        [supplierId],
      );
      if (!supplier.rowCount) {
        throw new ResourceOperationsError("Fornecedor inativo ou inexistente.", 422);
      }
    }
    const id = await recordMovement(client, operator, {
      type: "entrada",
      sourceDepositId: null,
      destinationDepositId,
      supplierId,
      deliveryId: null,
      reason,
      items,
    });
    return { id };
  }

  if (action === "stock.transfer") {
    const sourceDepositId = parseUuid(input.sourceDepositId);
    const destinationDepositId = parseUuid(input.destinationDepositId);
    if (sourceDepositId === destinationDepositId) {
      throw new ResourceOperationsError(
        "Origem e destino da transferência devem ser diferentes.",
        400,
      );
    }
    const items = parseResourceItems(input.items);
    await ensureOrganizationDeposit(client, sourceDepositId, operator.organizationId);
    await ensureOrganizationDeposit(
      client,
      destinationDepositId,
      operator.organizationId,
    );
    for (const item of items) await ensureActiveMaterial(client, item.materialId);
    const id = await recordMovement(client, operator, {
      type: "transferencia",
      sourceDepositId,
      destinationDepositId,
      supplierId: null,
      deliveryId: null,
      reason,
      items,
    });
    return { id };
  }

  throw new ResourceOperationsError("Ação de estoque desconhecida.", 400);
}

async function executeDeliveryAction(
  client: PoolClient,
  operator: Operator,
  input: Record<string, unknown>,
): Promise<{ id?: string; updatedAt?: string }> {
  const action = input.action;

  if (action === "delivery.plan") {
    const protocolId = parseUuid(input.protocolId);
    const familyOccurrenceId = parseUuid(input.familyOccurrenceId);
    const plannedAt = parseTimestamp(input.plannedAt);
    requiredText(input.reason, 3, 500);
    const items = parseDeliveryItems(input.items);
    const protocol = await ensureScopedProtocol(
      client,
      operator,
      protocolId,
      true,
    );
    const family = await client.query(
      `SELECT 1 FROM dc.familia_ocorrencia
       WHERE id = $1 AND ocorrencia_id = $2`,
      [familyOccurrenceId, protocol.occurrence_id],
    );
    if (!family.rowCount) {
      throw new ResourceOperationsError(
        "Família e protocolo não pertencem à mesma ocorrência.",
        422,
      );
    }
    for (const item of items) await ensureActiveMaterial(client, item.materialId);
    const delivery = await client.query<{ id: string }>(
      `INSERT INTO dc.entrega
         (protocolo_id, familia_ocorrencia_id, situacao, prevista_em)
       VALUES ($1, $2, 'planejada', $3)
       RETURNING id`,
      [protocolId, familyOccurrenceId, plannedAt],
    );
    for (const item of items) {
      await client.query(
        `INSERT INTO dc.item_entrega
           (entrega_id, material_id, quantidade_planejada, quantidade_entregue)
         VALUES ($1, $2, $3, 0)`,
        [delivery.rows[0].id, item.materialId, item.planned],
      );
    }
    return { id: delivery.rows[0].id };
  }

  if (action === "delivery.realize") {
    const deliveryId = parseUuid(input.deliveryId);
    const expectedUpdatedAt = parseExpectedUpdatedAt(input.expectedUpdatedAt);
    const depositId = parseUuid(input.depositId);
    const recipientId = parseUuid(input.recipientId);
    const reason = requiredText(input.reason, 3, 500);
    const deliveredItems = parseDeliveredItems(input.items);
    await ensureOrganizationDeposit(client, depositId, operator.organizationId);

    const deliveryResult = await client.query<{
      id: string;
      protocol_id: string;
      family_occurrence_id: string;
      status: string;
      updated_at: Date;
      receipt_id: string | null;
    }>(
      `SELECT delivery.id, delivery.protocolo_id AS protocol_id,
              delivery.familia_ocorrencia_id AS family_occurrence_id,
              delivery.situacao AS status,
              delivery.atualizado_em AS updated_at,
              delivery.comprovante_id AS receipt_id
       FROM dc.entrega delivery
       WHERE delivery.id = $1
       FOR UPDATE`,
      [deliveryId],
    );
    const delivery = deliveryResult.rows[0];
    if (!delivery) throw new ResourceOperationsError("Entrega não encontrada.", 404);
    if (delivery.status !== "planejada") {
      throw new ResourceOperationsError(
        "Somente entregas planejadas podem ser realizadas.",
        409,
      );
    }
    if (delivery.updated_at.toISOString() !== expectedUpdatedAt) {
      throw new ResourceOperationsError(
        "A entrega foi alterada. Atualize os dados.",
        409,
      );
    }
    const protocol = await ensureScopedProtocol(
      client,
      operator,
      delivery.protocol_id,
      true,
    );
    const receipt = await client.query(
      `SELECT 1 FROM dc.arquivo
       WHERE id = $1 AND situacao = 'disponivel'`,
      [delivery.receipt_id],
    );
    if (!delivery.receipt_id || !receipt.rowCount) {
      throw new ResourceOperationsError(
        "Anexe e libere um comprovante privado antes de realizar a entrega.",
        422,
      );
    }

    const recipient = await client.query(
      `SELECT 1
       FROM dc.familia_ocorrencia family_occurrence
       JOIN dc.membro_familia member
         ON member.familia_id = family_occurrence.familia_id
        AND member.pessoa_id = $3
        AND member.inicio <= CURRENT_DATE
        AND (member.fim IS NULL OR member.fim > CURRENT_DATE)
       WHERE family_occurrence.id = $1
         AND family_occurrence.ocorrencia_id = $2`,
      [delivery.family_occurrence_id, protocol.occurrence_id, recipientId],
    );
    if (!recipient.rowCount) {
      throw new ResourceOperationsError(
        "A pessoa recebedora não é membro vigente da família vinculada.",
        422,
      );
    }

    const plannedItems = await client.query<{
      id: string;
      material_id: string;
      planned: string;
    }>(
      `SELECT id, material_id, quantidade_planejada::text AS planned
       FROM dc.item_entrega
       WHERE entrega_id = $1
       FOR UPDATE`,
      [deliveryId],
    );
    if (plannedItems.rowCount === 0) {
      throw new ResourceOperationsError("A entrega não possui itens planejados.", 409);
    }
    const plannedByMaterial = new Map(
      plannedItems.rows.map((item) => [item.material_id, item]),
    );
    const deliveredByMaterial = new Map(
      deliveredItems.map((item) => [item.materialId, item.quantity]),
    );
    if (deliveredByMaterial.size !== plannedByMaterial.size) {
      throw new ResourceOperationsError(
        "Informe a quantidade entregue para cada item planejado.",
        400,
      );
    }
    let hasDeliveredItem = false;
    for (const [materialId, planned] of plannedByMaterial) {
      const quantity = deliveredByMaterial.get(materialId);
      if (quantity === undefined || Number(quantity) > Number(planned.planned)) {
        throw new ResourceOperationsError(
          "A quantidade entregue deve ser informada e não pode superar a planejada.",
          422,
        );
      }
      if (Number(quantity) > 0) hasDeliveredItem = true;
    }
    if (!hasDeliveredItem) {
      throw new ResourceOperationsError(
        "Informe ao menos um material efetivamente entregue.",
        422,
      );
    }

    const movementItems = deliveredItems.filter(
      (item) => Number(item.quantity) > 0,
    );
    for (const item of movementItems) {
      const available = await client.query<{ balance: string }>(
        `SELECT COALESCE(saldo, 0)::text AS balance
         FROM dc.saldo_estoque
         WHERE deposito_id = $1 AND material_id = $2`,
        [depositId, item.materialId],
      );
      if (Number(available.rows[0]?.balance ?? "0") < Number(item.quantity)) {
        throw new ResourceOperationsError(
          "Saldo insuficiente para concluir a entrega.",
          409,
        );
      }
    }

    for (const [materialId, planned] of plannedByMaterial) {
      const quantity = deliveredByMaterial.get(materialId) ?? "0";
      await client.query(
        `UPDATE dc.item_entrega
         SET quantidade_entregue = $2
         WHERE id = $1`,
        [planned.id, quantity],
      );
    }
    const movementId = await recordMovement(client, operator, {
      type: "saida",
      sourceDepositId: depositId,
      destinationDepositId: null,
      supplierId: null,
      deliveryId: null,
      reason,
      items: movementItems,
    });
    await client.query(
      `INSERT INTO dc.pessoa_ocorrencia
         (pessoa_id, ocorrencia_id, papel, registrado_em, origem)
       VALUES ($1, $2, 'recebedor', clock_timestamp(), 'estoque')
       ON CONFLICT (pessoa_id, ocorrencia_id, papel) DO NOTHING`,
      [recipientId, protocol.occurrence_id],
    );
    const updated = await client.query<{ updated_at: Date }>(
      `UPDATE dc.entrega
       SET situacao = 'realizada', realizada_em = clock_timestamp(),
           responsavel_id = $2, recebedor_id = $3,
           movimentacao_saida_id = $4
       WHERE id = $1
       RETURNING atualizado_em AS updated_at`,
      [deliveryId, operator.id, recipientId, movementId],
    );
    return { updatedAt: updated.rows[0].updated_at.toISOString() };
  }

  if (action === "delivery.cancel") {
    const deliveryId = parseUuid(input.deliveryId);
    const expectedUpdatedAt = parseExpectedUpdatedAt(input.expectedUpdatedAt);
    const reason = requiredText(input.reason, 3, 500);
    const current = await client.query<{
      protocol_id: string;
      status: string;
      updated_at: Date;
    }>(
      `SELECT protocolo_id AS protocol_id, situacao AS status,
              atualizado_em AS updated_at
       FROM dc.entrega
       WHERE id = $1
       FOR UPDATE`,
      [deliveryId],
    );
    const delivery = current.rows[0];
    if (!delivery) throw new ResourceOperationsError("Entrega não encontrada.", 404);
    if (delivery.status !== "planejada") {
      throw new ResourceOperationsError(
        "Somente entregas planejadas podem ser canceladas.",
        409,
      );
    }
    if (delivery.updated_at.toISOString() !== expectedUpdatedAt) {
      throw new ResourceOperationsError(
        "A entrega foi alterada. Atualize os dados.",
        409,
      );
    }
    await ensureScopedProtocol(client, operator, delivery.protocol_id, true);
    const updated = await client.query<{ updated_at: Date }>(
      `UPDATE dc.entrega
       SET situacao = 'cancelada', motivo_cancelamento = $2
       WHERE id = $1
       RETURNING atualizado_em AS updated_at`,
      [deliveryId, reason],
    );
    return { updatedAt: updated.rows[0].updated_at.toISOString() };
  }

  if (action === "delivery.return") {
    const deliveryId = parseUuid(input.deliveryId);
    const depositId = parseUuid(input.depositId);
    const reason = requiredText(input.reason, 3, 500);
    const items = parseResourceItems(input.items);
    await ensureOrganizationDeposit(client, depositId, operator.organizationId);
    const delivery = await client.query<{
      protocol_id: string;
      status: string;
      source_deposit_id: string | null;
    }>(
      `SELECT delivery.protocolo_id AS protocol_id,
              delivery.situacao AS status,
              movement.origem_deposito_id AS source_deposit_id
       FROM dc.entrega delivery
       LEFT JOIN dc.movimentacao_estoque movement
         ON movement.id = delivery.movimentacao_saida_id
       WHERE delivery.id = $1
       FOR UPDATE OF delivery`,
      [deliveryId],
    );
    const current = delivery.rows[0];
    if (!current || current.status !== "realizada") {
      throw new ResourceOperationsError(
        "Devoluções exigem uma entrega realizada.",
        409,
      );
    }
    if (current.source_deposit_id !== depositId) {
      throw new ResourceOperationsError(
        "A devolução deve retornar ao depósito de origem da entrega.",
        422,
      );
    }
    await ensureScopedProtocol(
      client,
      operator,
      current.protocol_id,
      false,
      true,
    );

    const deliveredItems = await client.query<{
      material_id: string;
      delivered: string;
      returned: string;
    }>(
      `SELECT delivered.material_id,
              delivered.quantidade_entregue::text AS delivered,
              COALESCE(returned.quantity, 0)::text AS returned
       FROM dc.item_entrega delivered
       LEFT JOIN LATERAL (
         SELECT sum(stock_item.quantidade) AS quantity
         FROM dc.movimentacao_estoque movement
         JOIN dc.item_movimentacao stock_item
           ON stock_item.movimentacao_id = movement.id
         WHERE movement.tipo = 'devolucao'
           AND movement.entrega_devolucao_id = $1
           AND stock_item.material_id = delivered.material_id
       ) returned ON true
       WHERE delivered.entrega_id = $1`,
      [deliveryId],
    );
    const allowed = new Map(
      deliveredItems.rows.map((item) => [
        item.material_id,
        Number(item.delivered) - Number(item.returned),
      ]),
    );
    if (
      items.some(
        (item) =>
          !allowed.has(item.materialId) ||
          Number(item.quantity) > (allowed.get(item.materialId) ?? 0),
      )
    ) {
      throw new ResourceOperationsError(
        "A devolução excede a quantidade efetivamente entregue.",
        409,
      );
    }
    const id = await recordMovement(client, operator, {
      type: "devolucao",
      sourceDepositId: null,
      destinationDepositId: depositId,
      supplierId: null,
      deliveryId,
      reason,
      items,
    });
    return { id };
  }

  if (action === "team.create") {
    const name = requiredText(input.name, 2, 120);
    const description = optionalText(input.description, 300);
    const created = await client.query<{ id: string }>(
      `INSERT INTO dc.equipe (orgao_id, nome, descricao, ativo)
       VALUES ($1, $2, $3, true)
       RETURNING id`,
      [operator.organizationId, name, description],
    );
    return { id: created.rows[0].id };
  }

  if (action === "team.toggle") {
    const teamId = parseUuid(input.teamId);
    const updated = await client.query<{ id: string }>(
      `UPDATE dc.equipe
       SET ativo = NOT ativo
       WHERE id = $1 AND orgao_id = $2
       RETURNING id`,
      [teamId, operator.organizationId],
    );
    if (!updated.rowCount) {
      throw new ResourceOperationsError("Equipe não encontrada no seu órgão.", 404);
    }
    return { id: updated.rows[0].id };
  }

  if (action === "organization.create") {
    const name = requiredText(input.name, 2, 160);
    const sigla = optionalText(input.sigla, 20);
    const type = requiredText(input.type, 2, 60);
    const contact = optionalText(input.contact, 160);
    const created = await client.query<{ id: string }>(
      `INSERT INTO dc.orgao (nome, sigla, tipo, contato, ativo)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id`,
      [name, sigla, type, contact],
    );
    return { id: created.rows[0].id };
  }

  if (action === "supplier.create") {
    const name = requiredText(input.name, 2, 160);
    const document = optionalText(input.document, 40);
    const contact = optionalText(input.contact, 160);
    const created = await client.query<{ id: string }>(
      `INSERT INTO dc.fornecedor (nome, documento, contato, ativo)
       VALUES ($1, $2, $3, true)
       RETURNING id`,
      [name, document, contact],
    );
    return { id: created.rows[0].id };
  }

  if (action === "supplier.toggle") {
    const supplierId = parseUuid(input.supplierId);
    const updated = await client.query<{ id: string }>(
      `UPDATE dc.fornecedor
       SET ativo = NOT ativo
       WHERE id = $1
       RETURNING id`,
      [supplierId],
    );
    if (!updated.rowCount) {
      throw new ResourceOperationsError("Fornecedor não encontrado.", 404);
    }
    return { id: updated.rows[0].id };
  }

  throw new ResourceOperationsError("Ação de entrega desconhecida.", 400);
}

export async function executeResourceOperation(
  operator: Operator,
  value: unknown,
  section: "stock" | "delivery",
): Promise<{ id?: string; updatedAt?: string }> {
  if (!isRecord(value) || typeof value.action !== "string") {
    throw new ResourceOperationsError("Comando inválido.", 400);
  }
  if (section === "stock") requireStockPermission(operator);
  else requireDeliveryPermission(operator);

  const action = value.action;
  const reason =
    typeof value.reason === "string" && value.reason.trim().length >= 3
      ? value.reason.trim()
      : `Operação de recursos: ${action}`;

  try {
    return await withTransaction(
      { userId: operator.id, reason },
      async (client) => {
        if (section === "stock") {
          return executeStockAction(client, operator, value);
        }
        return executeDeliveryAction(client, operator, value);
      },
      { isolationLevel: "READ COMMITTED" },
    );
  } catch (error) {
    if (error instanceof ResourceOperationsError) throw error;
    const mapped = mapDatabaseError(error);
    if (mapped) throw mapped;
    throw error;
  }
}
