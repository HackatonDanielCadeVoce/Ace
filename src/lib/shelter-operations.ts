import "server-only";

import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";
import { InternalHttpError } from "@/lib/internal-post";
import type { Operator } from "@/lib/operator-auth";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ShelterAlertLevel = "overflow" | "critical" | "normal" | "closed";

export interface ShelteredPersonDto {
  id: string;
  personId: string;
  name: string;
  enteredAt: string;
}

export interface ShelterAdmissionDto {
  id: string;
  operationId: string;
  familyId: string;
  responsibleName: string;
  enteredAt: string;
  observation: string | null;
  activePeopleCount: number;
  people: ShelteredPersonDto[];
}

export interface ShelterSupplyNeedDto {
  label: string;
  quantity: number;
  unit: string;
  stockMatchName: string | null;
  stockAvailable: number | null;
}

export interface ShelterOperationItemDto {
  id: string;
  name: string;
  address: string;
  neighborhood: string;
  municipality: string;
  publicContact: string | null;
  registeredCapacity: number;
  lat: number | null;
  lng: number | null;
  operation: {
    id: string;
    eventId: string | null;
    eventName: string | null;
    openedAt: string;
    operationalCapacity: number;
    occupied: number;
    overflow: number;
    availableSpots: number;
    occupancyPct: number;
    activeFamiliesCount: number;
  } | null;
  alertLevel: ShelterAlertLevel;
  supplyNeeds: ShelterSupplyNeedDto[];
  admissions: ShelterAdmissionDto[];
}

export interface ShelterEventOptionDto {
  id: string;
  name: string;
  status: string;
}

export interface SheltersDashboardDataDto {
  simulated: boolean;
  canManage: boolean;
  canManageDeliveries: boolean;
  events: ShelterEventOptionDto[];
  shelters: ShelterOperationItemDto[];
  summary: {
    totalShelters: number;
    openShelters: number;
    totalOperationalCapacity: number;
    totalOccupied: number;
    totalOverflow: number;
    criticalOrOverflowCount: number;
    activeFamilies: number;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertUuid(value: unknown, label: string): string {
  if (typeof value !== "string" || !UUID_REGEX.test(value.trim())) {
    throw new InternalHttpError(`${label} inválido.`, 400);
  }
  return value.trim();
}

function assertReason(value: unknown, fallback?: string): string {
  const raw = typeof value === "string" ? value.trim() : "";
  const finalReason = raw || fallback || "";
  if (finalReason.length < 3 || finalReason.length > 300) {
    throw new InternalHttpError(
      "Informe uma justificativa operacional entre 3 e 300 caracteres.",
      400,
    );
  }
  return finalReason;
}

function assertCanManageShelters(operator: Operator): void {
  if (operator.simulation) {
    throw new InternalHttpError(
      "A gestão de abrigos e acolhimentos está desabilitada na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("abrigo.gerenciar")) {
    throw new InternalHttpError(
      "A permissão abrigo.gerenciar é necessária para esta operação.",
      403,
    );
  }
}

function normalizeDigits(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const digits = value.replace(/\D/g, "");
  return digits.length > 0 ? digits : null;
}

function computeAlertLevel(
  operation: ShelterOperationItemDto["operation"],
): ShelterAlertLevel {
  if (!operation) return "closed";
  if (operation.overflow > 0 || operation.occupied > operation.operationalCapacity) {
    return "overflow";
  }
  if (operation.operationalCapacity > 0 && operation.occupancyPct >= 85) {
    return "critical";
  }
  return "normal";
}

function matchStockItem(
  stockItems: Array<{ name: string; balance: number }>,
  keywords: string[],
): { name: string; balance: number } | null {
  const normalized = stockItems.map((item) => ({
    ...item,
    lower: item.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase(),
  }));
  for (const kw of keywords) {
    const found = normalized.find((item) => item.lower.includes(kw));
    if (found) return { name: found.name, balance: found.balance };
  }
  return null;
}

function buildSupplyNeeds(
  occupied: number,
  activeFamilies: number,
  overflow: number,
  stockItems: Array<{ name: string; balance: number }>,
): ShelterSupplyNeedDto[] {
  if (occupied <= 0) return [];
  const mattressesNeeded = overflow > 0 ? Math.max(overflow, Math.ceil(occupied * 0.25)) : Math.ceil(occupied * 0.2);
  const basketsNeeded = Math.max(1, activeFamilies || Math.ceil(occupied / 4));
  const hygieneNeeded = Math.max(1, activeFamilies || Math.ceil(occupied / 3));
  const waterNeeded = Math.max(2, Math.ceil(occupied / 2));

  const specs: Array<{
    label: string;
    quantity: number;
    unit: string;
    keywords: string[];
  }> = [
    {
      label: "Colchões / dormitório",
      quantity: mattressesNeeded,
      unit: "un",
      keywords: ["colch", "cobertor", "dormit"],
    },
    {
      label: "Cestas básicas",
      quantity: basketsNeeded,
      unit: "cestas",
      keywords: ["cesta", "aliment"],
    },
    {
      label: "Kits de higiene / limpeza",
      quantity: hygieneNeeded,
      unit: "kits",
      keywords: ["higiene", "limpeza", "kit"],
    },
    {
      label: "Água potável",
      quantity: waterNeeded,
      unit: "fardos",
      keywords: ["agua", "galao", "fardo"],
    },
  ];

  return specs.map((spec) => {
    const match = matchStockItem(stockItems, spec.keywords);
    return {
      label: spec.label,
      quantity: spec.quantity,
      unit: spec.unit,
      stockMatchName: match?.name ?? null,
      stockAvailable: match ? Math.floor(match.balance) : null,
    };
  });
}

export async function listSheltersOperations(
  operator: Operator,
): Promise<SheltersDashboardDataDto> {
  const canManage =
    !operator.simulation && operator.permissionCodes.includes("abrigo.gerenciar");
  const canManageDeliveries =
    !operator.simulation && operator.permissionCodes.includes("entrega.gerenciar");

  if (operator.simulation || !process.env.DATABASE_URL?.trim()) {
    return {
      simulated: true,
      canManage: false,
      canManageDeliveries: false,
      events: [],
      shelters: [],
      summary: {
        totalShelters: 0,
        openShelters: 0,
        totalOperationalCapacity: 0,
        totalOccupied: 0,
        totalOverflow: 0,
        criticalOrOverflowCount: 0,
        activeFamilies: 0,
      },
    };
  }

  return withReadOnlyTransaction(
    { userId: operator.id },
    async (client) => {
      const transversal = operator.permissionCodes.includes("ambito.transversal");

      const [eventsRes, sheltersRes, admissionsRes, stockRes] = await Promise.all([
        client.query<{ id: string; name: string; status: string }>(
          `SELECT id::text, nome AS name, situacao AS status
           FROM dc.evento_desastre
           WHERE situacao IN ('ativo', 'monitoramento')
           ORDER BY CASE situacao WHEN 'ativo' THEN 0 ELSE 1 END, inicio DESC`,
        ),
        client.query<{
          id: string;
          name: string;
          public_contact: string | null;
          registered_capacity: number;
          logradouro: string | null;
          numero: string | null;
          neighborhood: string | null;
          municipality: string;
          lat: number | null;
          lng: number | null;
          operation_id: string | null;
          event_id: string | null;
          event_name: string | null;
          opened_at: Date | null;
          operational_capacity: number | null;
          occupied: number;
          overflow: number;
          active_families: number;
        }>(
          `SELECT
             a.id::text,
             a.nome AS name,
             a.contato_publico AS public_contact,
             a.capacidade_cadastrada AS registered_capacity,
             l.logradouro,
             l.numero,
             l.bairro AS neighborhood,
             l.municipio AS municipality,
             CASE WHEN l.ponto IS NOT NULL THEN ST_Y(l.ponto) ELSE NULL END AS lat,
             CASE WHEN l.ponto IS NOT NULL THEN ST_X(l.ponto) ELSE NULL END AS lng,
             op.id::text AS operation_id,
             op.evento_id::text AS event_id,
             ev.nome AS event_name,
             op.inicio AS opened_at,
             op.capacidade_operacional AS operational_capacity,
             COALESCE(oc.ocupacao, 0)::int AS occupied,
             COALESCE(oc.excedente, 0)::int AS overflow,
             COALESCE((
               SELECT count(*)::int
               FROM dc.acolhimento ac
               WHERE ac.operacao_abrigo_id = op.id
                 AND ac.saida_em IS NULL
             ), 0)::int AS active_families
           FROM dc.abrigo a
           JOIN dc.local l ON l.id = a.local_id
           LEFT JOIN dc.operacao_abrigo op
             ON op.abrigo_id = a.id AND op.situacao = 'aberta' AND op.fim IS NULL
           LEFT JOIN dc.evento_desastre ev ON ev.id = op.evento_id
           LEFT JOIN dc.ocupacao_abrigos oc ON oc.operacao_id = op.id
           WHERE a.ativo
             AND ($1::boolean OR a.orgao_id = $2::uuid)
           ORDER BY
             CASE WHEN op.id IS NOT NULL THEN 0 ELSE 1 END,
             COALESCE(oc.excedente, 0) DESC,
             CASE
               WHEN op.capacidade_operacional > 0
                 THEN COALESCE(oc.ocupacao, 0)::float / op.capacidade_operacional
               ELSE 0
             END DESC,
             a.nome ASC`,
          [transversal, operator.organizationId],
        ),
        client.query<{
          admission_id: string;
          operation_id: string;
          family_id: string;
          responsible_name: string | null;
          entered_at: Date;
          observation: string | null;
          person_admission_id: string;
          person_id: string;
          person_name: string;
          person_entered_at: Date;
        }>(
          `SELECT
             ac.id::text AS admission_id,
             ac.operacao_abrigo_id::text AS operation_id,
             ac.familia_id::text AS family_id,
             resp.nome AS responsible_name,
             ac.entrada_em AS entered_at,
             ac.observacao AS observation,
             pa.id::text AS person_admission_id,
             pa.pessoa_id::text AS person_id,
             p.nome AS person_name,
             pa.entrada_em AS person_entered_at
           FROM dc.acolhimento ac
           JOIN dc.operacao_abrigo op
             ON op.id = ac.operacao_abrigo_id AND op.situacao = 'aberta' AND op.fim IS NULL
           JOIN dc.abrigo a ON a.id = op.abrigo_id AND a.ativo
           JOIN dc.familia f ON f.id = ac.familia_id
           LEFT JOIN dc.pessoa resp ON resp.id = f.responsavel_id
           JOIN dc.pessoa_acolhida pa
             ON pa.acolhimento_id = ac.id AND pa.saida_em IS NULL
           JOIN dc.pessoa p ON p.id = pa.pessoa_id
           WHERE ac.saida_em IS NULL
             AND ($1::boolean OR a.orgao_id = $2::uuid)
           ORDER BY ac.entrada_em DESC, pa.entrada_em ASC, p.nome ASC`,
          [transversal, operator.organizationId],
        ),
        client
          .query<{ name: string; balance: string }>(
            `SELECT m.nome AS name, COALESCE(SUM(s.saldo), 0)::text AS balance
             FROM dc.material m
             LEFT JOIN dc.saldo_estoque s ON s.material_id = m.id
             WHERE m.ativo
             GROUP BY m.id, m.nome`,
          )
          .catch(() => ({ rows: [] as Array<{ name: string; balance: string }> })),
      ]);

      const stockItems = stockRes.rows.map((r) => ({
        name: r.name,
        balance: Number(r.balance) || 0,
      }));

      // Agrupa acolhimentos ativos por operacao_id
      const admissionsByOp = new Map<string, Map<string, ShelterAdmissionDto>>();
      for (const row of admissionsRes.rows) {
        let opMap = admissionsByOp.get(row.operation_id);
        if (!opMap) {
          opMap = new Map();
          admissionsByOp.set(row.operation_id, opMap);
        }
        let adm = opMap.get(row.admission_id);
        if (!adm) {
          adm = {
            id: row.admission_id,
            operationId: row.operation_id,
            familyId: row.family_id,
            responsibleName: row.responsible_name ?? row.person_name,
            enteredAt: row.entered_at.toISOString(),
            observation: row.observation,
            activePeopleCount: 0,
            people: [],
          };
          opMap.set(row.admission_id, adm);
        }
        adm.people.push({
          id: row.person_admission_id,
          personId: row.person_id,
          name: row.person_name,
          enteredAt: row.person_entered_at.toISOString(),
        });
        adm.activePeopleCount = adm.people.length;
      }

      const shelters: ShelterOperationItemDto[] = sheltersRes.rows.map((row) => {
        const address =
          [row.logradouro, row.numero].filter(Boolean).join(", ") ||
          "Endereço a confirmar";
        const operation =
          row.operation_id && row.opened_at !== null && row.operational_capacity !== null
            ? (() => {
                const cap = row.operational_capacity;
                const occ = row.occupied;
                const pct = cap > 0 ? Math.round((occ / cap) * 100) : occ > 0 ? 100 : 0;
                return {
                  id: row.operation_id,
                  eventId: row.event_id,
                  eventName: row.event_name,
                  openedAt: row.opened_at.toISOString(),
                  operationalCapacity: cap,
                  occupied: occ,
                  overflow: row.overflow,
                  availableSpots: Math.max(0, cap - occ),
                  occupancyPct: pct,
                  activeFamiliesCount: row.active_families,
                };
              })()
            : null;

        const alertLevel = computeAlertLevel(operation);
        const admissions = operation
          ? Array.from(admissionsByOp.get(operation.id)?.values() ?? [])
          : [];
        const supplyNeeds = operation
          ? buildSupplyNeeds(
              operation.occupied,
              operation.activeFamiliesCount,
              operation.overflow,
              stockItems,
            )
          : [];

        return {
          id: row.id,
          name: row.name,
          address,
          neighborhood: row.neighborhood ?? row.municipality,
          municipality: row.municipality,
          publicContact: row.public_contact,
          registeredCapacity: row.registered_capacity,
          lat: row.lat !== null ? Number(row.lat) : null,
          lng: row.lng !== null ? Number(row.lng) : null,
          operation,
          alertLevel,
          supplyNeeds,
          admissions,
        };
      });

      const openList = shelters.filter((s) => s.operation !== null);
      const summary = {
        totalShelters: shelters.length,
        openShelters: openList.length,
        totalOperationalCapacity: openList.reduce(
          (acc, s) => acc + (s.operation?.operationalCapacity ?? 0),
          0,
        ),
        totalOccupied: openList.reduce(
          (acc, s) => acc + (s.operation?.occupied ?? 0),
          0,
        ),
        totalOverflow: openList.reduce(
          (acc, s) => acc + (s.operation?.overflow ?? 0),
          0,
        ),
        criticalOrOverflowCount: openList.filter(
          (s) => s.alertLevel === "critical" || s.alertLevel === "overflow",
        ).length,
        activeFamilies: openList.reduce(
          (acc, s) => acc + (s.operation?.activeFamiliesCount ?? 0),
          0,
        ),
      };

      return {
        simulated: false,
        canManage,
        canManageDeliveries,
        events: eventsRes.rows,
        shelters,
        summary,
      };
    },
  );
}

export async function openShelterOperation(
  operator: Operator,
  rawInput: unknown,
): Promise<{ operationId: string; shelterName: string }> {
  assertCanManageShelters(operator);
  if (!isRecord(rawInput)) {
    throw new InternalHttpError("Dados inválidos para abertura de abrigo.", 400);
  }

  const shelterId = assertUuid(rawInput.shelterId, "Abrigo");
  const eventId =
    typeof rawInput.eventId === "string" && rawInput.eventId.trim()
      ? assertUuid(rawInput.eventId, "Evento")
      : null;
  const capacityNum = Number(rawInput.operationalCapacity);
  if (!Number.isInteger(capacityNum) || capacityNum < 1 || capacityNum > 100_000) {
    throw new InternalHttpError(
      "Informe uma capacidade operacional inteira maior que zero.",
      400,
    );
  }
  const reason = assertReason(
    rawInput.reason,
    "Abertura operacional de abrigo para acolhimento emergencial",
  );
  const transversal = operator.permissionCodes.includes("ambito.transversal");

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const shelterRes = await client.query<{ id: string; nome: string }>(
        `SELECT id::text, nome
         FROM dc.abrigo
         WHERE id = $1 AND ativo AND ($2::boolean OR orgao_id = $3::uuid)
         FOR UPDATE`,
        [shelterId, transversal, operator.organizationId],
      );
      const shelter = shelterRes.rows[0];
      if (!shelter) {
        throw new InternalHttpError("Abrigo não encontrado ou fora do seu órgão.", 404);
      }

      const existing = await client.query<{ id: string }>(
        `SELECT id::text FROM dc.operacao_abrigo WHERE abrigo_id = $1 AND fim IS NULL LIMIT 1`,
        [shelterId],
      );
      if (existing.rows[0]) {
        throw new InternalHttpError(
          "Este abrigo já possui uma operação aberta em andamento.",
          409,
        );
      }

      if (eventId) {
        const ev = await client.query<{ id: string }>(
          `SELECT id::text FROM dc.evento_desastre WHERE id = $1`,
          [eventId],
        );
        if (!ev.rows[0]) {
          throw new InternalHttpError("Evento de desastre não encontrado.", 404);
        }
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO dc.operacao_abrigo (
           abrigo_id, evento_id, inicio, capacidade_operacional, situacao
         )
         VALUES ($1, $2, clock_timestamp(), $3, 'aberta')
         RETURNING id::text`,
        [shelterId, eventId, capacityNum],
      );

      return {
        operationId: inserted.rows[0].id,
        shelterName: shelter.nome,
      };
    },
  );
}

export async function updateShelterCapacity(
  operator: Operator,
  rawInput: unknown,
): Promise<{ operationId: string; operationalCapacity: number }> {
  assertCanManageShelters(operator);
  if (!isRecord(rawInput)) {
    throw new InternalHttpError("Dados inválidos.", 400);
  }
  const operationId = assertUuid(rawInput.operationId, "Operação de abrigo");
  const capacityNum = Number(rawInput.operationalCapacity);
  if (!Number.isInteger(capacityNum) || capacityNum < 1 || capacityNum > 100_000) {
    throw new InternalHttpError(
      "Informe uma capacidade operacional inteira maior que zero.",
      400,
    );
  }
  const reason = assertReason(
    rawInput.reason,
    "Readequação da capacidade operacional do abrigo",
  );
  const transversal = operator.permissionCodes.includes("ambito.transversal");

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const updated = await client.query<{ id: string }>(
        `UPDATE dc.operacao_abrigo op
         SET capacidade_operacional = $2
         FROM dc.abrigo a
         WHERE op.id = $1
           AND op.abrigo_id = a.id
           AND op.situacao = 'aberta'
           AND op.fim IS NULL
           AND ($3::boolean OR a.orgao_id = $4::uuid)
         RETURNING op.id::text`,
        [operationId, capacityNum, transversal, operator.organizationId],
      );
      if (!updated.rows[0]) {
        throw new InternalHttpError(
          "Operação de abrigo aberta não encontrada.",
          404,
        );
      }
      return { operationId, operationalCapacity: capacityNum };
    },
  );
}

export async function closeShelterOperation(
  operator: Operator,
  rawInput: unknown,
): Promise<{ operationId: string; checkedOutFamilies: number }> {
  assertCanManageShelters(operator);
  if (!isRecord(rawInput)) {
    throw new InternalHttpError("Dados inválidos para encerramento.", 400);
  }
  const operationId = assertUuid(rawInput.operationId, "Operação de abrigo");
  const forceCheckout = rawInput.forceCheckout === true;
  const reason = assertReason(
    rawInput.reason,
    "Encerramento da operação emergencial de abrigo",
  );
  const transversal = operator.permissionCodes.includes("ambito.transversal");

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const opRes = await client.query<{ id: string }>(
        `SELECT op.id::text
         FROM dc.operacao_abrigo op
         JOIN dc.abrigo a ON a.id = op.abrigo_id
         WHERE op.id = $1
           AND op.situacao = 'aberta'
           AND op.fim IS NULL
           AND ($2::boolean OR a.orgao_id = $3::uuid)
         FOR UPDATE`,
        [operationId, transversal, operator.organizationId],
      );
      if (!opRes.rows[0]) {
        throw new InternalHttpError(
          "Operação de abrigo aberta não encontrada.",
          404,
        );
      }

      const activeRes = await client.query<{ active_families: number }>(
        `SELECT count(*)::int AS active_families
         FROM dc.acolhimento
         WHERE operacao_abrigo_id = $1 AND saida_em IS NULL`,
        [operationId],
      );
      const activeFamilies = activeRes.rows[0]?.active_families ?? 0;
      if (activeFamilies > 0 && !forceCheckout) {
        throw new InternalHttpError(
          `Ainda há ${activeFamilies} família(s) acolhida(s). Confirme o encerramento com saída das famílias ou registre o check-out antes.`,
          409,
        );
      }

      const nowRes = await client.query<{ ts: Date }>(
        `SELECT clock_timestamp() AS ts`,
      );
      const nowTs = nowRes.rows[0].ts;

      if (activeFamilies > 0) {
        await client.query(
          `UPDATE dc.pessoa_acolhida pa
           SET saida_em = $2
           FROM dc.acolhimento ac
           WHERE pa.acolhimento_id = ac.id
             AND ac.operacao_abrigo_id = $1
             AND pa.saida_em IS NULL`,
          [operationId, nowTs],
        );
        await client.query(
          `UPDATE dc.acolhimento
           SET saida_em = $2
           WHERE operacao_abrigo_id = $1
             AND saida_em IS NULL`,
          [operationId, nowTs],
        );
      }

      await client.query(
        `UPDATE dc.operacao_abrigo
         SET situacao = 'encerrada', fim = $2
         WHERE id = $1`,
        [operationId, nowTs],
      );

      return { operationId, checkedOutFamilies: activeFamilies };
    },
  );
}

export async function checkInFamilyToShelter(
  operator: Operator,
  rawInput: unknown,
): Promise<{
  admissionId: string;
  peopleCount: number;
  occupiedAfter: number;
  operationalCapacity: number;
  overflow: number;
}> {
  assertCanManageShelters(operator);
  if (!isRecord(rawInput)) {
    throw new InternalHttpError("Dados inválidos para check-in.", 400);
  }

  const operationId = assertUuid(rawInput.operationId, "Operação de abrigo");
  const responsibleName =
    typeof rawInput.responsibleName === "string"
      ? rawInput.responsibleName.trim()
      : "";
  if (responsibleName.length < 3 || responsibleName.length > 140) {
    throw new InternalHttpError(
      "Informe o nome do responsável familiar (mínimo 3 caracteres).",
      400,
    );
  }

  const cpf = normalizeDigits(rawInput.cpf);
  if (cpf && cpf.length !== 11) {
    throw new InternalHttpError("CPF deve conter 11 dígitos (ou ficar em branco).", 400);
  }
  const phone = normalizeDigits(rawInput.phone);
  const observation =
    typeof rawInput.observation === "string" && rawInput.observation.trim()
      ? rawInput.observation.trim().slice(0, 400)
      : null;

  const additionalNamesRaw = Array.isArray(rawInput.additionalNames)
    ? rawInput.additionalNames
        .filter((item): item is string => typeof item === "string")
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
        .slice(0, 14)
    : [];

  const totalPeopleRequested = Number(rawInput.totalPeople ?? 1);
  if (
    !Number.isInteger(totalPeopleRequested) ||
    totalPeopleRequested < 1 ||
    totalPeopleRequested > 15
  ) {
    throw new InternalHttpError(
      "Informe entre 1 e 15 pessoas no acolhimento familiar.",
      400,
    );
  }

  const reason = assertReason(
    rawInput.reason,
    `Acolhimento emergencial da família de ${responsibleName}`,
  );
  const transversal = operator.permissionCodes.includes("ambito.transversal");

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const opRes = await client.query<{
        id: string;
        capacidade_operacional: number;
      }>(
        `SELECT op.id::text, op.capacidade_operacional
         FROM dc.operacao_abrigo op
         JOIN dc.abrigo a ON a.id = op.abrigo_id
         WHERE op.id = $1
           AND op.situacao = 'aberta'
           AND op.fim IS NULL
           AND ($2::boolean OR a.orgao_id = $3::uuid)
         FOR UPDATE`,
        [operationId, transversal, operator.organizationId],
      );
      const op = opRes.rows[0];
      if (!op) {
        throw new InternalHttpError(
          "Operação de abrigo aberta não encontrada.",
          404,
        );
      }

      const tsRes = await client.query<{ ts: Date; br_date: string }>(
        `SELECT clock_timestamp() AS ts,
                (clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date::text AS br_date`,
      );
      const nowTs = tsRes.rows[0].ts;
      const brDate = tsRes.rows[0].br_date;

      // Verifica se CPF já está acolhido atualmente para retornar mensagem amigável
      let responsiblePersonId: string | null = null;
      if (cpf) {
        const existingPerson = await client.query<{ id: string }>(
          `SELECT id::text FROM dc.pessoa WHERE cpf = $1 LIMIT 1`,
          [cpf],
        );
        if (existingPerson.rows[0]) {
          responsiblePersonId = existingPerson.rows[0].id;
          const alreadySheltered = await client.query<{ id: string }>(
            `SELECT id::text FROM dc.pessoa_acolhida
             WHERE pessoa_id = $1 AND saida_em IS NULL LIMIT 1`,
            [responsiblePersonId],
          );
          if (alreadySheltered.rows[0]) {
            throw new InternalHttpError(
              "Esta pessoa (CPF) já consta com acolhimento ativo em um abrigo.",
              409,
            );
          }
        }
      }

      if (!responsiblePersonId) {
        const createdResp = await client.query<{ id: string }>(
          `INSERT INTO dc.pessoa (nome, cpf, telefone)
           VALUES ($1, $2, $3)
           RETURNING id::text`,
          [responsibleName, cpf, phone],
        );
        responsiblePersonId = createdResp.rows[0].id;
      }

      const famRes = await client.query<{ id: string }>(
        `INSERT INTO dc.familia (responsavel_id, cadastrada_em, observacao)
         VALUES ($1, $2, $3)
         RETURNING id::text`,
        [responsiblePersonId, nowTs, observation ?? "Família cadastrada no check-in de abrigo"],
      );
      const familyId = famRes.rows[0].id;

      const memberIds: string[] = [responsiblePersonId];
      await client.query(
        `INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio)
         VALUES ($1, $2, 'responsavel', $3::date)`,
        [familyId, responsiblePersonId, brDate],
      );

      const extraCount = Math.max(additionalNamesRaw.length, totalPeopleRequested - 1);
      const surname = responsibleName.split(/\s+/).at(-1) ?? responsibleName;

      for (let i = 0; i < extraCount; i++) {
        const memberName =
          additionalNamesRaw[i] ?? `Acompanhante ${i + 1} (Família ${surname})`;
        const createdMember = await client.query<{ id: string }>(
          `INSERT INTO dc.pessoa (nome) VALUES ($1) RETURNING id::text`,
          [memberName],
        );
        const memberId = createdMember.rows[0].id;
        memberIds.push(memberId);
        await client.query(
          `INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio)
           VALUES ($1, $2, 'dependente', $3::date)`,
          [familyId, memberId, brDate],
        );
      }

      const admRes = await client.query<{ id: string }>(
        `INSERT INTO dc.acolhimento (
           operacao_abrigo_id, familia_id, entrada_em, observacao
         )
         VALUES ($1, $2, $3, $4)
         RETURNING id::text`,
        [operationId, familyId, nowTs, observation],
      );
      const admissionId = admRes.rows[0].id;

      for (const personId of memberIds) {
        await client.query(
          `INSERT INTO dc.pessoa_acolhida (acolhimento_id, pessoa_id, entrada_em)
           VALUES ($1, $2, $3)`,
          [admissionId, personId, nowTs],
        );
      }

      const occRes = await client.query<{ ocupacao: number; excedente: number }>(
        `SELECT COALESCE(ocupacao, 0)::int AS ocupacao,
                COALESCE(excedente, 0)::int AS excedente
         FROM dc.ocupacao_abrigos
         WHERE operacao_id = $1`,
        [operationId],
      );

      return {
        admissionId,
        peopleCount: memberIds.length,
        occupiedAfter: occRes.rows[0]?.ocupacao ?? memberIds.length,
        operationalCapacity: op.capacidade_operacional,
        overflow: occRes.rows[0]?.excedente ?? 0,
      };
    },
  );
}

export async function checkOutFamilyFromShelter(
  operator: Operator,
  rawInput: unknown,
): Promise<{ admissionId: string; checkedOutCount: number }> {
  assertCanManageShelters(operator);
  if (!isRecord(rawInput)) {
    throw new InternalHttpError("Dados inválidos para check-out.", 400);
  }
  const admissionId = assertUuid(rawInput.admissionId, "Acolhimento");
  const reason = assertReason(
    rawInput.reason,
    "Saída registrada de família acolhida no abrigo",
  );
  const transversal = operator.permissionCodes.includes("ambito.transversal");

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const admRes = await client.query<{ id: string }>(
        `SELECT ac.id::text
         FROM dc.acolhimento ac
         JOIN dc.operacao_abrigo op ON op.id = ac.operacao_abrigo_id
         JOIN dc.abrigo a ON a.id = op.abrigo_id
         WHERE ac.id = $1
           AND ac.saida_em IS NULL
           AND ($2::boolean OR a.orgao_id = $3::uuid)
         FOR UPDATE`,
        [admissionId, transversal, operator.organizationId],
      );
      if (!admRes.rows[0]) {
        throw new InternalHttpError(
          "Acolhimento ativo não encontrado.",
          404,
        );
      }

      const tsRes = await client.query<{ ts: Date }>(
        `SELECT clock_timestamp() AS ts`,
      );
      const nowTs = tsRes.rows[0].ts;

      const updatedPeople = await client.query(
        `UPDATE dc.pessoa_acolhida
         SET saida_em = $2
         WHERE acolhimento_id = $1 AND saida_em IS NULL`,
        [admissionId, nowTs],
      );
      await client.query(
        `UPDATE dc.acolhimento
         SET saida_em = $2
         WHERE id = $1`,
        [admissionId, nowTs],
      );

      return {
        admissionId,
        checkedOutCount: updatedPeople.rowCount ?? 0,
      };
    },
  );
}

export async function checkOutPersonFromShelter(
  operator: Operator,
  rawInput: unknown,
): Promise<{ personAdmissionId: string; familyClosed: boolean }> {
  assertCanManageShelters(operator);
  if (!isRecord(rawInput)) {
    throw new InternalHttpError("Dados inválidos para saída individual.", 400);
  }
  const personAdmissionId = assertUuid(
    rawInput.personAdmissionId,
    "Pessoa acolhida",
  );
  const reason = assertReason(
    rawInput.reason,
    "Saída individual registrada no abrigo",
  );
  const transversal = operator.permissionCodes.includes("ambito.transversal");

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const paRes = await client.query<{ id: string; acolhimento_id: string }>(
        `SELECT pa.id::text, pa.acolhimento_id::text
         FROM dc.pessoa_acolhida pa
         JOIN dc.acolhimento ac ON ac.id = pa.acolhimento_id
         JOIN dc.operacao_abrigo op ON op.id = ac.operacao_abrigo_id
         JOIN dc.abrigo a ON a.id = op.abrigo_id
         WHERE pa.id = $1
           AND pa.saida_em IS NULL
           AND ($2::boolean OR a.orgao_id = $3::uuid)
         FOR UPDATE`,
        [personAdmissionId, transversal, operator.organizationId],
      );
      const row = paRes.rows[0];
      if (!row) {
        throw new InternalHttpError(
          "Registro de pessoa acolhida ativa não encontrado.",
          404,
        );
      }

      const tsRes = await client.query<{ ts: Date }>(
        `SELECT clock_timestamp() AS ts`,
      );
      const nowTs = tsRes.rows[0].ts;

      await client.query(
        `UPDATE dc.pessoa_acolhida SET saida_em = $2 WHERE id = $1`,
        [personAdmissionId, nowTs],
      );

      const remaining = await client.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt
         FROM dc.pessoa_acolhida
         WHERE acolhimento_id = $1 AND saida_em IS NULL`,
        [row.acolhimento_id],
      );
      let familyClosed = false;
      if ((remaining.rows[0]?.cnt ?? 0) === 0) {
        await client.query(
          `UPDATE dc.acolhimento SET saida_em = $2 WHERE id = $1`,
          [row.acolhimento_id, nowTs],
        );
        familyClosed = true;
      }

      return { personAdmissionId, familyClosed };
    },
  );
}
