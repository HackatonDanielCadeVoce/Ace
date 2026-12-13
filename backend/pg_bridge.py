"""Ponte opcional somente leitura entre o FastAPI e o PostgreSQL/PostGIS oficial do NEXO."""

from __future__ import annotations

import logging
from typing import Any

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:  # pragma: no cover - psycopg pode estar ausente fora do runtime completo
    psycopg = None  # type: ignore[assignment]
    dict_row = None  # type: ignore[assignment]

logger = logging.getLogger(__name__)


class PostgresBridge:
    """Executa consultas somente leitura nas views públicas e ocupação de abrigos."""

    def __init__(self, dsn: str) -> None:
        self._dsn = dsn.strip()

    @classmethod
    def from_url(cls, url: str | None) -> PostgresBridge | None:
        if not url or not url.strip() or psycopg is None:
            return None
        return cls(url.strip())

    def _connect(self):
        assert psycopg is not None
        return psycopg.connect(
            self._dsn,
            connect_timeout=3,
            row_factory=dict_row,
        )

    def health(self) -> dict[str, Any]:
        if psycopg is None:
            return {"connected": False, "error": "psycopg_unavailable"}
        try:
            with self._connect() as conn:
                with conn.transaction():
                    conn.execute("SET LOCAL TRANSACTION READ ONLY")
                    conn.execute("SELECT 1")
                    row = conn.execute(
                        """
                        SELECT
                          (SELECT count(*)::int FROM publico.abrigos) AS abrigos,
                          (SELECT count(*)::int FROM publico.alertas) AS alertas,
                          (SELECT count(*)::int FROM publico.areas) AS areas
                        """
                    ).fetchone()
            counts = {
                "abrigos": int(row["abrigos"]) if row else 0,
                "alertas": int(row["alertas"]) if row else 0,
                "areas": int(row["areas"]) if row else 0,
            }
            return {"connected": True, "counts": counts}
        except Exception as exc:
            logger.warning("PostgresBridge health check falhou (%s)", type(exc).__name__)
            return {"connected": False, "error": type(exc).__name__}

    def list_shelters(self) -> list[dict[str, Any]]:
        if psycopg is None:
            return []
        try:
            with self._connect() as conn:
                with conn.transaction():
                    conn.execute("SET LOCAL TRANSACTION READ ONLY")
                    rows = conn.execute(
                        """
                        SELECT
                          ab.id::text AS id,
                          ab.nome,
                          ab.contato_publico,
                          ab.logradouro,
                          ab.numero,
                          ab.bairro,
                          ab.municipio,
                          ab.uf,
                          public.ST_Y(ab.ponto) AS lat,
                          public.ST_X(ab.ponto) AS lon,
                          ab.inicio,
                          ab.capacidade_operacional,
                          coalesce(max(oa.ocupacao), 0)::int AS ocupadas
                        FROM publico.abrigos ab
                        LEFT JOIN dc.ocupacao_abrigos oa ON oa.abrigo_id = ab.id
                        GROUP BY
                          ab.id, ab.nome, ab.contato_publico, ab.logradouro, ab.numero,
                          ab.bairro, ab.municipio, ab.uf, ab.ponto, ab.inicio, ab.capacidade_operacional
                        ORDER BY ab.nome ASC
                        """
                    ).fetchall()
        except Exception as exc:
            logger.warning("PostgresBridge list_shelters falhou (%s)", type(exc).__name__)
            return []

        shelters: list[dict[str, Any]] = []
        for row in rows:
            occ = int(row["ocupadas"] or 0)
            cap = int(row["capacidade_operacional"] or 0)
            partes_end = [
                row.get("logradouro"),
                row.get("numero"),
                row.get("bairro"),
                f"{row['municipio']}/{row['uf']}" if row.get("municipio") and row.get("uf") else row.get("municipio"),
            ]
            address = ", ".join(str(p).strip() for p in partes_end if p) or "Pelotas/RS"
            inicio = row.get("inicio")
            updated_at = inicio.isoformat().replace("+00:00", "Z") if hasattr(inicio, "isoformat") else ""
            contato = row.get("contato_publico")
            shelters.append(
                {
                    "id": str(row["id"]),
                    "name": str(row["nome"]),
                    "address": address,
                    "lat": float(row["lat"]) if row.get("lat") is not None else -31.7654,
                    "lon": float(row["lon"]) if row.get("lon") is not None else -52.3376,
                    "may2024_families": 0,
                    "may2024_people": occ,
                    "capacity": cap,
                    "current_occupancy": occ,
                    "status": "lotado" if cap > 0 and occ >= cap else "ativo",
                    "needs_note": f"Contato público: {contato}" if contato else "",
                    "updated_at": updated_at,
                }
            )
        return shelters

    def list_alerts(self) -> list[dict[str, Any]]:
        if psycopg is None:
            return []
        try:
            with self._connect() as conn:
                with conn.transaction():
                    conn.execute("SET LOCAL TRANSACTION READ ONLY")
                    rows = conn.execute(
                        """
                        SELECT
                          a.id::text AS id,
                          a.titulo,
                          a.mensagem,
                          a.severidade,
                          a.emitido_em,
                          a.valido_desde,
                          a.valido_ate,
                          a.fonte,
                          coalesce(array_agg(DISTINCT ar.nome) FILTER (WHERE ar.nome IS NOT NULL), '{}') AS areas
                        FROM publico.alertas a
                        LEFT JOIN publico.alertas_areas aa ON aa.alerta_id = a.id
                        LEFT JOIN publico.areas ar ON ar.id = aa.area_id
                        GROUP BY
                          a.id, a.titulo, a.mensagem, a.severidade,
                          a.emitido_em, a.valido_desde, a.valido_ate, a.fonte
                        ORDER BY a.emitido_em DESC
                        """
                    ).fetchall()
        except Exception as exc:
            logger.warning("PostgresBridge list_alerts falhou (%s)", type(exc).__name__)
            return []

        alerts: list[dict[str, Any]] = []
        for row in rows:
            alerts.append(
                {
                    "id": str(row["id"]),
                    "titulo": row["titulo"],
                    "mensagem": row["mensagem"],
                    "severidade": row["severidade"],
                    "fonte": row["fonte"],
                    "emitido_em": row["emitido_em"].isoformat() if row.get("emitido_em") else "",
                    "valido_desde": row["valido_desde"].isoformat() if row.get("valido_desde") else "",
                    "valido_ate": row["valido_ate"].isoformat() if row.get("valido_ate") else "",
                    "areas": list(row["areas"] or []),
                }
            )
        return alerts
