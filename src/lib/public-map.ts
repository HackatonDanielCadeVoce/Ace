import "server-only";

import type { PoolClient } from "pg";

import type { Operator } from "@/lib/operator-auth";
import { withReadOnlyTransaction } from "@/lib/db-transaction";
import {
  listarAbrigosPublicos,
  listarAlertasPublicos,
  type AbrigoPublicoDto,
  type AlertaPublicoDto,
} from "@/lib/publico-db";

export interface PublicMapGeometry {
  type: "Point" | "LineString" | "MultiPolygon";
  coordinates: unknown;
}

export interface PublicMapArea {
  id: string;
  name: string;
  category: string;
  geometry: PublicMapGeometry;
  validFrom: string;
  validUntil: string | null;
}

export interface PublicMapShelter {
  id: string;
  name: string;
  neighborhood: string | null;
  municipality: string;
  geometry: PublicMapGeometry;
}

export interface PublicMapAlert {
  id: string;
  title: string;
  message: string;
  severity: string;
  source: string;
  validUntil: string;
  areaIds: string[];
}

export interface PublicMapData {
  simulated: boolean;
  areas: PublicMapArea[];
  shelters: PublicMapShelter[];
  alerts: PublicMapAlert[];
  forecastsAvailable: false;
}

export interface PublicCommunitySnapshot {
  databaseConfigured: boolean;
  alerts: AlertaPublicoDto[];
  shelters: AbrigoPublicoDto[];
  mapAreas: PublicMapArea[];
  mapShelters: PublicMapShelter[];
  mapAlerts: PublicMapAlert[];
}

async function queryPublicMapCore(client: PoolClient): Promise<{
  areas: PublicMapArea[];
  shelters: PublicMapShelter[];
  alerts: PublicMapAlert[];
}> {
  const [areas, shelters, alerts] = await Promise.all([
    client.query<{
      id: string;
      name: string;
      category: string;
      geometry: PublicMapGeometry;
      valid_from: Date;
      valid_until: Date | null;
    }>(
      `SELECT id, nome AS name, categoria AS category,
              public.ST_AsGeoJSON(geometria)::jsonb AS geometry,
              valida_desde AS valid_from, valida_ate AS valid_until
       FROM publico.areas
       ORDER BY nome, id`,
    ),
    client.query<{
      id: string;
      name: string;
      neighborhood: string | null;
      municipality: string;
      geometry: PublicMapGeometry;
    }>(
      `SELECT DISTINCT ON (id)
              id, nome AS name, bairro AS neighborhood,
              municipio AS municipality,
              public.ST_AsGeoJSON(ponto)::jsonb AS geometry
       FROM publico.abrigos
       WHERE ponto IS NOT NULL
       ORDER BY id, inicio DESC`,
    ),
    client.query<{
      id: string;
      title: string;
      message: string;
      severity: string;
      source: string;
      valid_until: Date;
      area_ids: string[];
    }>(
      `SELECT alert.id, alert.titulo AS title, alert.mensagem AS message,
              alert.severidade AS severity, alert.fonte AS source,
              alert.valido_ate AS valid_until,
              COALESCE(area_links.area_ids, ARRAY[]::uuid[]) AS area_ids
       FROM publico.alertas alert
       LEFT JOIN LATERAL (
         SELECT array_agg(link.area_id ORDER BY link.area_id) AS area_ids
         FROM publico.alertas_areas link
         WHERE link.alerta_id = alert.id
       ) area_links ON true
       ORDER BY alert.emitido_em DESC, alert.id`,
    ),
  ]);

  return {
    areas: areas.rows.map((area) => ({
      ...area,
      validFrom: area.valid_from.toISOString(),
      validUntil: area.valid_until?.toISOString() ?? null,
    })),
    shelters: shelters.rows,
    alerts: alerts.rows.map((alert) => ({
      id: alert.id,
      title: alert.title,
      message: alert.message,
      severity: alert.severity,
      source: alert.source,
      validUntil: alert.valid_until.toISOString(),
      areaIds: alert.area_ids,
    })),
  };
}

export async function getPublicMapData(
  operator: Operator,
): Promise<PublicMapData> {
  if (!operator.permissionCodes.includes("ocorrencia.ler")) {
    throw new Error("A permissão ocorrencia.ler é necessária.");
  }
  if (operator.simulation) {
    return {
      simulated: true,
      areas: [],
      shelters: [],
      alerts: [],
      forecastsAvailable: false,
    };
  }

  const core = await withReadOnlyTransaction({ userId: operator.id }, (client) =>
    queryPublicMapCore(client),
  );
  return {
    simulated: false,
    ...core,
    forecastsAvailable: false,
  };
}

export async function getPublicCommunitySnapshot(): Promise<PublicCommunitySnapshot> {
  if (!process.env.DATABASE_URL?.trim()) {
    return {
      databaseConfigured: false,
      alerts: [],
      shelters: [],
      mapAreas: [],
      mapShelters: [],
      mapAlerts: [],
    };
  }

  try {
    const [alerts, shelters, mapCore] = await Promise.all([
      listarAlertasPublicos(),
      listarAbrigosPublicos(),
      withReadOnlyTransaction({ reason: "Portal público da comunidade" }, (client) =>
        queryPublicMapCore(client),
      ),
    ]);

    return {
      databaseConfigured: true,
      alerts,
      shelters,
      mapAreas: mapCore.areas,
      mapShelters: mapCore.shelters,
      mapAlerts: mapCore.alerts,
    };
  } catch (error) {
    console.error(
      "Falha ao carregar snapshot público da comunidade:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return {
      databaseConfigured: true,
      alerts: [],
      shelters: [],
      mapAreas: [],
      mapShelters: [],
      mapAlerts: [],
    };
  }
}
