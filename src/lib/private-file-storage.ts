import "server-only";

import { createHash, randomUUID } from "node:crypto";
import {
  chmod,
  mkdir,
  open,
  readFile,
  realpath,
  rm,
} from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";

import type { Operator } from "@/lib/operator-auth";
import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";
import { ProtocolWorkflowError } from "@/lib/protocol-workflow";

export const privateFileMaxSizeBytes = 10 * 1024 * 1024;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowedTypes = new Map([
  ["application/pdf", { extension: "pdf", signature: Buffer.from("%PDF-") }],
  ["image/jpeg", { extension: "jpg", signature: Buffer.from([0xff, 0xd8, 0xff]) }],
  [
    "image/png",
    {
      extension: "png",
      signature: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
  ],
]);

export interface PrivateFileMetadata {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  status: "recebido" | "disponivel" | "bloqueado" | "removido";
  receivedAt: string;
}

interface StoredFile {
  key: string;
  hash: string;
  sizeBytes: number;
  mimeType: string;
  name: string;
}

function storageRoot(): string {
  if (process.env.NODE_ENV === "production") {
    throw new ProtocolWorkflowError(
      "O armazenamento local de desenvolvimento não está habilitado em produção.",
      503,
    );
  }

  const configuredPath = process.env.NEXUS_PRIVATE_STORAGE_PATH?.trim();
  return resolve(
    configuredPath || resolve(process.cwd(), ".nexus-private-files"),
  );
}

function startsWithPath(parent: string, child: string): boolean {
  const path = relative(parent, child);
  return path === "" || (!path.startsWith(`..`) && !isAbsolute(path));
}

async function ensurePrivateRoot(): Promise<string> {
  const configuredRoot = storageRoot();
  const publicRoot = resolve(process.cwd(), "public");
  if (startsWithPath(publicRoot, configuredRoot)) {
    throw new Error("NEXUS_PRIVATE_STORAGE_PATH não pode estar no diretório público.");
  }

  await mkdir(configuredRoot, { recursive: true, mode: 0o700 });
  const root = await realpath(configuredRoot);
  if (startsWithPath(publicRoot, root)) {
    throw new Error("O armazenamento privado resolve para dentro do diretório público.");
  }
  await chmod(root, 0o700);
  return root;
}

function sanitizedName(value: string): string {
  const name = value
    .replaceAll("\\", "/")
    .split("/")
    .at(-1)
    ?.replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 180);

  if (!name) {
    throw new ProtocolWorkflowError("O arquivo precisa ter um nome válido.", 400);
  }
  return name;
}

async function storeBytes(
  file: File,
  bytes: Buffer,
): Promise<StoredFile> {
  if (bytes.length > privateFileMaxSizeBytes || bytes.length === 0) {
    throw new ProtocolWorkflowError(
      "O arquivo deve ter conteúdo e não pode exceder 10 MB.",
      400,
    );
  }
  const type = allowedTypes.get(file.type);
  if (!type || !bytes.subarray(0, type.signature.length).equals(type.signature)) {
    throw new ProtocolWorkflowError(
      "Formato não permitido ou assinatura do arquivo inválida. Use PDF, JPEG ou PNG.",
      400,
    );
  }
  const name = sanitizedName(file.name);

  const id = randomUUID();
  const key = `${id}.${type.extension}`;
  const root = await ensurePrivateRoot();
  const destination = resolve(root, key);
  const handle = await open(destination, "wx", 0o600);
  try {
    await handle.writeFile(bytes);
    await handle.sync();
  } catch (error) {
    await rm(destination, { force: true });
    throw error;
  } finally {
    await handle.close();
  }

  return {
    key,
    hash: createHash("sha256").update(bytes).digest("hex"),
    sizeBytes: bytes.length,
    mimeType: file.type,
    name,
  };
}

async function discardStoredFile(key: string): Promise<void> {
  const root = await ensurePrivateRoot();
  await rm(resolve(root, key), { force: true });
}

export async function uploadInspectionFile(
  operator: Operator,
  protocolNumber: string,
  inspectionId: string,
  file: File,
): Promise<PrivateFileMetadata> {
  if (operator.simulation) {
    throw new ProtocolWorkflowError(
      "Uploads estão desabilitados na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("vistoria.gerenciar")) {
    throw new ProtocolWorkflowError(
      "A permissão vistoria.gerenciar é necessária para anexar arquivos.",
      403,
    );
  }
  if (file.size > privateFileMaxSizeBytes) {
    throw new ProtocolWorkflowError("O arquivo não pode exceder 10 MB.", 400);
  }
  if (!uuidPattern.test(inspectionId) || !protocolNumber.trim() || protocolNumber.length > 100) {
    throw new ProtocolWorkflowError("Protocolo ou vistoria inválidos.", 400);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const stored = await storeBytes(file, bytes);
  try {
    return await withTransaction(
      {
        userId: operator.id,
        reason: `Upload de arquivo para vistoria do protocolo ${protocolNumber}`,
      },
      async (client) => {
        const inspection = await client.query<{ id: string }>(
          `SELECT vistoria.id
           FROM dc.vistoria
           JOIN dc.protocolo ON protocolo.id = vistoria.protocolo_id
           WHERE vistoria.id = $1
             AND protocolo.numero = $2
             AND vistoria.situacao <> 'cancelada'
             AND (
               $5::boolean
               OR protocolo.responsavel_id IN (
                 SELECT id FROM dc.usuario_interno
                 WHERE orgao_id = $3 AND ativo
               )
               OR EXISTS (
                 SELECT 1 FROM dc.encaminhamento
                 WHERE protocolo_id = protocolo.id AND orgao_id = $3
               )
               OR EXISTS (
                 SELECT 1 FROM dc.tarefa_atendimento
                 WHERE protocolo_id = protocolo.id
                   AND responsavel_id = $4
               )
             )
           FOR UPDATE OF vistoria`,
          [
            inspectionId,
            protocolNumber,
            operator.organizationId,
            operator.id,
            operator.permissionCodes.includes("ambito.transversal"),
          ],
        );
        if (!inspection.rowCount) {
          throw new ProtocolWorkflowError(
            "Vistoria não encontrada ou fora do escopo autorizado.",
            404,
          );
        }

        const inserted = await client.query<{
          id: string;
          received_at: Date;
        }>(
          `INSERT INTO dc.arquivo
             (chave_armazenamento, nome_original, mime_type, tamanho_bytes,
              hash_conteudo, recebido_em, origem, situacao)
           VALUES ($1, $2, $3, $4, $5, clock_timestamp(), 'upload_interno', 'recebido')
           RETURNING id, recebido_em AS received_at`,
          [stored.key, stored.name, stored.mimeType, stored.sizeBytes, stored.hash],
        );
        await client.query(
          `INSERT INTO dc.vistoria_arquivo(vistoria_id, arquivo_id)
           VALUES ($1, $2)`,
          [inspectionId, inserted.rows[0].id],
        );

        return {
          id: inserted.rows[0].id,
          name: stored.name,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          status: "recebido",
          receivedAt: inserted.rows[0].received_at.toISOString(),
        };
      },
    );
  } catch (error) {
    await discardStoredFile(stored.key);
    throw error;
  }
}

export async function uploadDeliveryReceipt(
  operator: Operator,
  deliveryId: string,
  file: File,
): Promise<PrivateFileMetadata> {
  if (operator.simulation) {
    throw new ProtocolWorkflowError(
      "Uploads estão desabilitados na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("entrega.gerenciar")) {
    throw new ProtocolWorkflowError(
      "A permissão entrega.gerenciar é necessária para anexar comprovantes.",
      403,
    );
  }
  if (file.size > privateFileMaxSizeBytes) {
    throw new ProtocolWorkflowError("O arquivo não pode exceder 10 MB.", 400);
  }
  if (!uuidPattern.test(deliveryId)) {
    throw new ProtocolWorkflowError("Entrega inválida.", 400);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const stored = await storeBytes(file, bytes);
  try {
    return await withTransaction(
      {
        userId: operator.id,
        reason: `Upload de comprovante da entrega ${deliveryId}`,
      },
      async (client) => {
        const delivery = await client.query<{ id: string }>(
          `SELECT delivery.id
           FROM dc.entrega delivery
           JOIN dc.protocolo protocol ON protocol.id = delivery.protocolo_id
           LEFT JOIN dc.usuario_interno responsible
             ON responsible.id = protocol.responsavel_id
           WHERE delivery.id = $1
             AND delivery.situacao = 'planejada'
             AND delivery.comprovante_id IS NULL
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
           FOR UPDATE OF delivery`,
          [deliveryId, operator.organizationId, operator.id],
        );
        if (!delivery.rowCount) {
          throw new ProtocolWorkflowError(
            "Entrega planejada não encontrada, já possui comprovante ou está fora do escopo.",
            404,
          );
        }

        const inserted = await client.query<{
          id: string;
          received_at: Date;
        }>(
          `INSERT INTO dc.arquivo
             (chave_armazenamento, nome_original, mime_type, tamanho_bytes,
              hash_conteudo, recebido_em, origem, situacao)
           VALUES ($1, $2, $3, $4, $5, clock_timestamp(), 'upload_interno', 'recebido')
           RETURNING id, recebido_em AS received_at`,
          [stored.key, stored.name, stored.mimeType, stored.sizeBytes, stored.hash],
        );
        await client.query(
          `UPDATE dc.entrega SET comprovante_id = $2 WHERE id = $1`,
          [deliveryId, inserted.rows[0].id],
        );
        return {
          id: inserted.rows[0].id,
          name: stored.name,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          status: "recebido",
          receivedAt: inserted.rows[0].received_at.toISOString(),
        };
      },
    );
  } catch (error) {
    await discardStoredFile(stored.key);
    throw error;
  }
}

export async function reviewInspectionFile(
  operator: Operator,
  fileId: string,
  decision: "disponivel" | "bloqueado",
  reason: string,
): Promise<void> {
  if (operator.simulation) {
    throw new ProtocolWorkflowError(
      "A revisão de arquivos está desabilitada na sessão de simulação.",
      403,
    );
  }
  if (
    !operator.permissionCodes.includes("documento.emitir") &&
    !operator.permissionCodes.includes("vistoria.gerenciar") &&
    !operator.permissionCodes.includes("entrega.gerenciar")
  ) {
    throw new ProtocolWorkflowError(
      "Permissão de vistoria, entrega ou emissão de documento necessária.",
      403,
    );
  }
  if (!reason.trim() || reason.trim().length > 500) {
    throw new ProtocolWorkflowError("Informe o motivo da revisão do arquivo.", 400);
  }

  await withTransaction(
    {
      userId: operator.id,
      reason: reason.trim(),
    },
    async (client) => {
      const canReviewInspection =
        operator.permissionCodes.includes("documento.emitir") ||
        operator.permissionCodes.includes("vistoria.gerenciar");
      const canReviewDelivery =
        operator.permissionCodes.includes("entrega.gerenciar");
      const file = await client.query<{
        id: string;
        attached_to_delivery: boolean;
      }>(
        `SELECT arquivo.id,
                EXISTS (
                  SELECT 1 FROM dc.entrega delivery
                  WHERE delivery.comprovante_id = arquivo.id
                    AND delivery.situacao = 'planejada'
                ) AS attached_to_delivery
         FROM dc.arquivo
         WHERE arquivo.id = $1
           AND arquivo.situacao = 'recebido'
           AND (
             ($5::boolean AND EXISTS (
               SELECT 1
               FROM dc.vistoria_arquivo inspection_file
               JOIN dc.vistoria inspection
                 ON inspection.id = inspection_file.vistoria_id
               JOIN dc.protocolo protocol ON protocol.id = inspection.protocolo_id
               WHERE inspection_file.arquivo_id = arquivo.id
                 AND (
                   $4::boolean
                   OR protocol.responsavel_id IN (
                     SELECT id FROM dc.usuario_interno
                     WHERE orgao_id = $2 AND ativo
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento
                     WHERE protocolo_id = protocol.id AND orgao_id = $2
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.tarefa_atendimento
                     WHERE protocolo_id = protocol.id AND responsavel_id = $3
                   )
                 )
             ))
             OR ($5::boolean AND EXISTS (
               SELECT 1
               FROM dc.documento_emitido doc
               JOIN dc.protocolo protocol ON protocol.id = doc.protocolo_id
               WHERE doc.arquivo_id = arquivo.id
                 AND (
                   $4::boolean
                   OR protocol.responsavel_id IN (
                     SELECT id FROM dc.usuario_interno
                     WHERE orgao_id = $2 AND ativo
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento
                     WHERE protocolo_id = protocol.id AND orgao_id = $2
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.tarefa_atendimento
                     WHERE protocolo_id = protocol.id AND responsavel_id = $3
                   )
                 )
             ))
             OR ($6::boolean AND EXISTS (
               SELECT 1
               FROM dc.entrega delivery
               JOIN dc.protocolo protocol ON protocol.id = delivery.protocolo_id
               WHERE delivery.comprovante_id = arquivo.id
                 AND delivery.situacao = 'planejada'
                 AND (
                   $4::boolean
                   OR protocol.responsavel_id IN (
                     SELECT id FROM dc.usuario_interno
                     WHERE orgao_id = $2 AND ativo
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento
                     WHERE protocolo_id = protocol.id AND orgao_id = $2
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.tarefa_atendimento
                     WHERE protocolo_id = protocol.id AND responsavel_id = $3
                   )
                 )
             ))
           )
         FOR UPDATE OF arquivo`,
        [
          fileId,
          operator.organizationId,
          operator.id,
          operator.permissionCodes.includes("ambito.transversal"),
          canReviewInspection,
          canReviewDelivery,
        ],
      );
      if (!file.rowCount) {
        throw new ProtocolWorkflowError(
          "Arquivo em quarentena não encontrado ou fora do escopo.",
          404,
        );
      }

      await client.query(
        `UPDATE dc.arquivo SET situacao = $2 WHERE id = $1`,
        [fileId, decision],
      );
      if (decision === "bloqueado" && file.rows[0].attached_to_delivery) {
        await client.query(
          `UPDATE dc.entrega
           SET comprovante_id = NULL
           WHERE comprovante_id = $1 AND situacao = 'planejada'`,
          [fileId],
        );
      }
    },
  );
}

export async function readInspectionFile(
  operator: Operator,
  fileId: string,
): Promise<{ metadata: PrivateFileMetadata; bytes: Buffer }> {
  if (operator.simulation) {
    throw new ProtocolWorkflowError(
      "Arquivos estão indisponíveis na sessão de simulação.",
      403,
    );
  }
  if (
    !operator.permissionCodes.includes("vistoria.gerenciar") &&
    !operator.permissionCodes.includes("documento.emitir") &&
    !operator.permissionCodes.includes("entrega.gerenciar")
  ) {
    throw new ProtocolWorkflowError(
      "Permissão específica para arquivos é necessária.",
      403,
    );
  }

  const canReadInspection =
    operator.permissionCodes.includes("vistoria.gerenciar") ||
    operator.permissionCodes.includes("documento.emitir");
  const canReadDelivery =
    operator.permissionCodes.includes("entrega.gerenciar");
  const result = await withReadOnlyTransaction(
    { userId: operator.id },
    (client) =>
      client.query<{
        id: string;
        key: string;
        name: string;
        mime_type: string;
        size_bytes: number;
        hash: string;
        status: PrivateFileMetadata["status"];
        received_at: Date;
      }>(
        `SELECT arquivo.id, arquivo.chave_armazenamento AS key,
                arquivo.nome_original AS name, arquivo.mime_type,
                arquivo.tamanho_bytes AS size_bytes, arquivo.situacao AS status,
                arquivo.hash_conteudo AS hash,
                arquivo.recebido_em AS received_at
         FROM dc.arquivo
         WHERE arquivo.id = $1
           AND arquivo.situacao IN ('recebido', 'disponivel')
           AND (
             ($5::boolean AND EXISTS (
               SELECT 1
               FROM dc.vistoria_arquivo inspection_file
               JOIN dc.vistoria inspection
                 ON inspection.id = inspection_file.vistoria_id
               JOIN dc.protocolo protocol ON protocol.id = inspection.protocolo_id
               WHERE inspection_file.arquivo_id = arquivo.id
                 AND (
                   $4::boolean
                   OR protocol.responsavel_id IN (
                     SELECT id FROM dc.usuario_interno
                     WHERE orgao_id = $2 AND ativo
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento
                     WHERE protocolo_id = protocol.id AND orgao_id = $2
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.tarefa_atendimento
                     WHERE protocolo_id = protocol.id AND responsavel_id = $3
                   )
                 )
             ))
             OR ($5::boolean AND EXISTS (
               SELECT 1
               FROM dc.documento_emitido doc
               JOIN dc.protocolo protocol ON protocol.id = doc.protocolo_id
               WHERE doc.arquivo_id = arquivo.id
                 AND (
                   $4::boolean
                   OR protocol.responsavel_id IN (
                     SELECT id FROM dc.usuario_interno
                     WHERE orgao_id = $2 AND ativo
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento
                     WHERE protocolo_id = protocol.id AND orgao_id = $2
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.tarefa_atendimento
                     WHERE protocolo_id = protocol.id AND responsavel_id = $3
                   )
                 )
             ))
             OR ($6::boolean AND EXISTS (
               SELECT 1
               FROM dc.entrega delivery
               JOIN dc.protocolo protocol ON protocol.id = delivery.protocolo_id
               WHERE delivery.comprovante_id = arquivo.id
                 AND delivery.situacao IN ('planejada', 'realizada')
                 AND (
                   $4::boolean
                   OR protocol.responsavel_id IN (
                     SELECT id FROM dc.usuario_interno
                     WHERE orgao_id = $2 AND ativo
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento
                     WHERE protocolo_id = protocol.id AND orgao_id = $2
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.tarefa_atendimento
                     WHERE protocolo_id = protocol.id AND responsavel_id = $3
                   )
                 )
             ))
           )
         LIMIT 1`,
        [
          fileId,
          operator.organizationId,
          operator.id,
          operator.permissionCodes.includes("ambito.transversal"),
          canReadInspection,
          canReadDelivery,
        ],
      ),
  );
  const file = result.rows[0];
  if (!file) {
    throw new ProtocolWorkflowError("Arquivo não encontrado.", 404);
  }

  const root = await ensurePrivateRoot();
  const bytes = await readFile(resolve(root, file.key));
  if (
    bytes.length !== file.size_bytes ||
    createHash("sha256").update(bytes).digest("hex") !== file.hash
  ) {
    throw new Error("O conteúdo armazenado não corresponde aos metadados do arquivo.");
  }

  return {
    metadata: {
      id: file.id,
      name: file.name,
      mimeType: file.mime_type,
      sizeBytes: file.size_bytes,
      status: file.status,
      receivedAt: file.received_at.toISOString(),
    },
    bytes,
  };
}
