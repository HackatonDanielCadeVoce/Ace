import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import {
  auth,
  DEMO_OPERATOR_SUBJECT,
  demoLoginEnabled,
} from "@/auth";
import { withReadOnlyTransaction } from "@/lib/db-transaction";

export type InternalArea =
  | "events"
  | "sources"
  | "registries"
  | "dashboard"
  | "map"
  | "alerts"
  | "reports"
  | "stock"
  | "deliveries"
  | "damage"
  | "protocols";

export interface Operator {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  permissionCodes: string[];
  profileNames: string[];
  simulation?: boolean;
  subject: string;
}

export type OperatorContext =
  | { kind: "unauthenticated" }
  | { kind: "unlinked" }
  | { kind: "operator"; operator: Operator };

interface OperatorRow {
  id: string;
  organization_id: string;
  organization_name: string;
  name: string;
  permission_codes: string[];
  profile_names: string[];
}

const areaPermissions: Record<InternalArea, readonly string[]> = {
  events: ["cadastro.gerenciar"],
  sources: ["cadastro.gerenciar"],
  registries: ["cadastro.gerenciar"],
  dashboard: ["ocorrencia.ler", "protocolo.gerenciar"],
  map: ["ocorrencia.ler"],
  alerts: ["alerta.publicar"],
  reports: ["ocorrencia.ler"],
  stock: ["estoque.gerenciar"],
  deliveries: ["estoque.gerenciar", "entrega.gerenciar"],
  damage: ["ocorrencia.ler"],
  protocols: ["ocorrencia.ler", "protocolo.gerenciar"],
};

const simulatedOperator: Operator = {
  id: "00000000-0000-0000-0000-000000000001",
  organizationId: "00000000-0000-0000-0000-000000000000",
  organizationName: "Ambiente de simulação",
  name: "Operador de demonstração",
  permissionCodes: [
    "ocorrencia.ler",
    "protocolo.gerenciar",
    "alerta.publicar",
    "estoque.gerenciar",
    "entrega.gerenciar",
  ],
  profileNames: ["Simulação local"],
  simulation: true,
  subject: DEMO_OPERATOR_SUBJECT,
};

export const getOperatorContext = cache(
  async (): Promise<OperatorContext> => {
    if (demoLoginEnabled) {
      return { kind: "operator", operator: simulatedOperator };
    }

    const session = await auth();
    const subject = session?.user?.subject;

    if (!subject) {
      return { kind: session ? "unlinked" : "unauthenticated" };
    }

    const result = await withReadOnlyTransaction({}, (client) =>
      client.query<OperatorRow>(
        `SELECT
           u.id,
           u.orgao_id AS organization_id,
           o.nome AS organization_name,
           u.nome_exibicao AS name,
           COALESCE(
             array_agg(DISTINCT p.codigo) FILTER (WHERE p.codigo IS NOT NULL),
             ARRAY[]::text[]
           ) AS permission_codes,
           COALESCE(
             array_agg(DISTINCT perfil.nome) FILTER (WHERE perfil.nome IS NOT NULL),
             ARRAY[]::text[]
           ) AS profile_names
         FROM dc.usuario_interno u
         JOIN dc.orgao o ON o.id = u.orgao_id AND o.ativo
         LEFT JOIN dc.usuario_perfil up ON up.usuario_id = u.id
         LEFT JOIN dc.perfil_acesso perfil
           ON perfil.id = up.perfil_id AND perfil.ativo
         LEFT JOIN dc.perfil_permissao pp ON pp.perfil_id = perfil.id
         LEFT JOIN dc.permissao p ON p.id = pp.permissao_id
         WHERE u.identificador_autenticacao = $1
           AND u.ativo
         GROUP BY u.id, u.orgao_id, o.nome, u.nome_exibicao`,
        [subject],
      ),
    );

    const row = result.rows[0];
    if (!row) {
      return { kind: "unlinked" };
    }

    return {
      kind: "operator",
      operator: {
        id: row.id,
        organizationId: row.organization_id,
        organizationName: row.organization_name,
        name: row.name,
        permissionCodes: row.permission_codes,
        profileNames: row.profile_names,
        subject,
      },
    };
  },
);

export function hasAnyPermission(
  operator: Operator,
  permissionCodes: readonly string[],
): boolean {
  return permissionCodes.some((code) => operator.permissionCodes.includes(code));
}

export function canAccessArea(
  operator: Operator,
  area: InternalArea,
): boolean {
  return hasAnyPermission(operator, areaPermissions[area]);
}

export function canReadProtocols(operator: Operator): boolean {
  return canAccessArea(operator, "protocols");
}

export function canManageProtocols(operator: Operator): boolean {
  return operator.permissionCodes.includes("protocolo.gerenciar");
}

export async function requireOperator(area: InternalArea): Promise<Operator> {
  const context = await getOperatorContext();

  if (context.kind === "unauthenticated") {
    redirect("/login");
  }

  if (context.kind === "unlinked") {
    redirect("/login?error=not-linked");
  }

  if (!canAccessArea(context.operator, area)) {
    redirect("/login?error=forbidden");
  }

  return context.operator;
}
