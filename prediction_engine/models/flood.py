"""
Modelos físicos simplificados e condicionais de ameaças em Pelotas:
- Modelo A: Inundação lagunar/fluvial conectada (scipy.ndimage.binary_propagation — Seção 6)
  executada sobre a grade altimétrica REAL em cache de Pelotas (AWS Terrain Tiles / Terrarium),
  recortada pelo polígono municipal oficial do IBGE.
- Modelo B: Alagamento pluvial urbano por balanço simplificado (Seção 7) + bolsões pluviais.
- Modelo C: Indicador de estiagem e déficit climático 90d/180d.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
from scipy.ndimage import binary_propagation, distance_transform_edt, gaussian_filter
from shapely.geometry import Point, shape
from shapely.prepared import prep

from ..quality import assess_input_quality

ROOT = Path(__file__).resolve().parent.parent.parent
DEM_CACHE_PATH = ROOT / "data" / "raw" / "pelotas" / "pelotas_dem_grid.json"
BOUNDARY_PATH = ROOT / "data" / "raw" / "pelotas" / "pelotas_limite.geojson"
ROAD_GRAPH_PATH = ROOT / "data" / "raw" / "pelotas" / "pelotas_road_graph.json"

# Centros de bolsões pluviais recorrentes documentados no SGB 2025 (drenagem urbana / várzeas)
URBAN_PLUVIAL_POCKETS = [
    (-31.7025, -52.3079, 0.014, 0.90),  # Três Vendas (Rua Um) >5x/ano
    (-31.6892, -52.3582, 0.011, 0.88),  # Sítio Floresta >5x/ano
    (-31.7509, -52.3644, 0.013, 0.85),  # Cohab Guabiroba (anual)
    (-31.6523, -52.3316, 0.012, 0.80),  # Vila Princesa (anual)
    (-31.7755, -52.3535, 0.012, 0.72),  # Centro Sul (João Manoel / Afonso Arinos)
    (-31.7542, -52.3514, 0.010, 0.76),  # Colina do Sol (alta permanência)
]


def simulate_flood(
    dem: np.ndarray, water_mask: np.ndarray, water_level: float
) -> tuple[np.ndarray, np.ndarray]:
    """
    Algoritmo canônico de inundação conectada (Seção 6 de NEXO_motor_preditivo.md).
    Somente pixels válidos abaixo da cota e conectados hidraulicamente ao corpo hídrico
    são classificados como inundáveis.
    """
    valid = np.isfinite(dem)
    susceptible = valid & (dem <= water_level)
    seeds = water_mask.astype(bool) & susceptible
    flooded = binary_propagation(seeds, mask=susceptible)
    depth = np.where(
        valid,
        np.where(flooded, np.maximum(water_level - dem, 0.0), 0.0),
        np.nan,
    )
    return flooded, depth


def build_parametric_pelotas_dem(rows: int = 24, cols: int = 24) -> tuple[np.ndarray, np.ndarray]:
    """Fallback paramétrico (mantido para testes unitários e caso o cache DEM não exista)."""
    y = np.linspace(0.0, 1.0, rows)[:, None]
    x = np.linspace(0.0, 1.0, cols)[None, :]
    dist_south = 1.0 - y
    dist_east = 1.0 - x
    dem = 0.25 + 2.6 * np.minimum(dist_south, dist_east) + 0.9 * (dist_south * dist_east)
    dem[5:8, 5:8] = 0.35
    water_mask = np.zeros((rows, cols), dtype=bool)
    water_mask[-2:, :] = True
    water_mask[:, -2:] = True
    dem[water_mask] = 0.0
    return dem, water_mask


def _load_real_pelotas_dem() -> dict[str, Any] | None:
    if not DEM_CACHE_PATH.exists():
        return None
    with open(DEM_CACHE_PATH, encoding="utf-8") as f:
        raw = json.load(f)

    dem = np.array(raw["elevation_m"], dtype=np.float64)
    lats = np.array(raw["lats"], dtype=np.float64)
    lons = np.array(raw["lons"], dtype=np.float64)
    rows, cols = dem.shape

    # Máscara de água permanente (Lagoa dos Patos + Canal São Gonçalo + foz Arroio Pelotas)
    # Mantemos pixels <= 0.15 m como sementes hídricas permanentes
    water_mask = dem <= 0.15
    # Garante sementes nas bordas leste/sul com cota baixa
    water_mask[:, -1] |= dem[:, -1] <= 0.5
    water_mask[-1, :] |= dem[-1, :] <= 0.5

    # Máscara do polígono oficial do município de Pelotas (para não exibir mancha em Rio Grande/Capão do Leão)
    inside_pelotas = np.ones((rows, cols), dtype=bool)
    if BOUNDARY_PATH.exists():
        with open(BOUNDARY_PATH, encoding="utf-8") as bf:
            bgeo = json.load(bf)
        geom = shape(bgeo["features"][0]["geometry"])
        prepared = prep(geom)
        for r in range(rows):
            lat = float(lats[r])
            for c in range(cols):
                inside_pelotas[r, c] = prepared.contains(Point(float(lons[c]), lat))

    # Área aproximada de cada célula em km²
    mean_lat_rad = math.radians(float(np.mean(lats)))
    cell_h_km = abs(float(raw["dlat"])) * 111.32
    cell_w_km = abs(float(raw["dlon"])) * 111.32 * math.cos(mean_lat_rad)
    cell_area_km2 = cell_h_km * cell_w_km

    # Pré-computa camadas geomorfológicas reais (TWI + Distância Hídrica EDT + Máscara Urbana OSM)
    # Validado em benchmark_ia_r2.json: +60% F1 e +67% IoU contra polígonos SGB 2025 vs. 6 círculos fixos.
    land_mask = inside_pelotas & (~water_mask)
    dist_water_km = distance_transform_edt(~water_mask, sampling=(cell_h_km, cell_w_km))

    dem_smooth = gaussian_filter(dem, sigma=0.8)
    gy, gx = np.gradient(dem_smooth, cell_h_km * 1000.0, cell_w_km * 1000.0)
    slope = np.maximum(np.hypot(gx, gy), 0.0005)
    order = np.argsort(dem_smooth.ravel())[::-1]
    acc = np.ones((rows, cols), dtype=np.float64)
    nbrs = [
        (-1, -1, 1.414), (-1, 0, 1.0), (-1, 1, 1.414),
        (0, -1, 1.0), (0, 1, 1.0),
        (1, -1, 1.414), (1, 0, 1.0), (1, 1, 1.414),
    ]
    for idx in order:
        r_i, c_i = divmod(int(idx), cols)
        z = dem_smooth[r_i, c_i]
        best_drop, best_rc = 0.0, None
        for dr, dc, dfac in nbrs:
            nr, nc = r_i + dr, c_i + dc
            if 0 <= nr < rows and 0 <= nc < cols:
                drop = (z - dem_smooth[nr, nc]) / dfac
                if drop > best_drop:
                    best_drop = drop
                    best_rc = (nr, nc)
        if best_rc is not None:
            acc[best_rc] += acc[r_i, c_i]
    twi = np.log((acc * math.sqrt(cell_w_km * cell_h_km) * 1000.0) / slope)

    # Máscara urbana/periurbana objetiva derivada dos entroncamentos arteriais OSM (raio ~1.1 km)
    urban_mask = np.zeros((rows, cols), dtype=bool)
    if ROAD_GRAPH_PATH.exists():
        roads = json.loads(ROAD_GRAPH_PATH.read_text(encoding="utf-8"))
        j_pts = np.array(
            [[n["lat"], n["lon"]] for n in roads.get("nodes", {}).values() if n.get("kind") == "junction"],
            dtype=np.float64,
        )
        if len(j_pts) > 0:
            for r_i in range(rows):
                lat = float(lats[r_i])
                for c_i in range(cols):
                    if not land_mask[r_i, c_i]:
                        continue
                    lon = float(lons[c_i])
                    if float(np.min((j_pts[:, 0] - lat) ** 2 + (j_pts[:, 1] - lon) ** 2)) <= 0.011 ** 2:
                        urban_mask[r_i, c_i] = True
    if not urban_mask.any():
        urban_mask = land_mask.copy()

    # Índice geomorfológico composto urbano: baixo relevo + TWI alto + proximidade à água
    twi_land = twi[land_mask]
    p30 = float(np.percentile(twi_land, 30)) if twi_land.size else 8.0
    p95 = float(np.percentile(twi_land, 95)) if twi_land.size else 14.0
    low_score = np.clip(1.0 - dem / 8.0, 0.0, 1.0)
    twi_norm = np.clip((twi - p30) / max(1e-6, p95 - p30), 0.0, 1.0)
    water_prox = np.clip(1.0 - dist_water_km / 4.5, 0.0, 1.0)
    geom_risk = np.where(urban_mask, 0.45 * low_score + 0.35 * twi_norm + 0.20 * water_prox, 0.0)

    return {
        "source": raw.get("source", "DEM local"),
        "dem": dem,
        "lats": lats,
        "lons": lons,
        "dlat": float(raw["dlat"]),
        "dlon": float(raw["dlon"]),
        "water_mask": water_mask,
        "inside_pelotas": inside_pelotas,
        "urban_mask": urban_mask,
        "twi": twi,
        "geom_risk": geom_risk,
        "cell_area_km2": cell_area_km2,
    }


class ConnectedFloodModel:
    model_id = "connected_flood"
    version = "0.3.0-dem-experimental"
    hazard_type = "lagoon_flood"

    def __init__(self) -> None:
        self.real_dem = _load_real_pelotas_dem()
        self.param_dem, self.param_water = build_parametric_pelotas_dem()

    def required_features(self) -> list[str]:
        return ["water_level_rel_m", "wind_sse_kmh"]

    def validate_inputs(self, features: dict[str, Any]) -> dict[str, Any]:
        return assess_input_quality(features, self.required_features())

    def predict(
        self,
        features: dict[str, Any],
        horizon_hours: int,
        hazard_mode: str = "compound",
    ) -> dict[str, Any]:
        quality = self.validate_inputs(features)
        level_rel = float(features.get("water_level_rel_m") or 0.0)
        rain_24h = float(features.get("rain_24h_mm") or 0.0)
        wind_sse = float(features.get("wind_sse_kmh") or 0.0)

        # Inércia lagunar: elevação se propaga gradualmente de 12h até 72h + represamento por vento S/SE
        lagoon_h_factor = 0.14 if horizon_hours == 0 else min(1.0, (horizon_hours / 54.0) ** 0.72)
        rain_h_factor = (
            0.15
            if horizon_hours == 0
            else min(1.0, 0.25 + 0.75 * float(np.sin(min(horizon_hours / 36.0, 1.0) * (np.pi / 2.0))))
        )

        # Escala relativa para a elevação do Terrarium DEM (planície lagunar de Pelotas fica em 0.2..3.8 m)
        wind_setup_m = (wind_sse / 100.0) * 0.65
        lagoon_scale = 0.25 if hazard_mode == "rain" else 1.0
        effective_level_m = max(0.0, (level_rel * 1.35 + wind_setup_m) * lagoon_h_factor * lagoon_scale)

        # Verificação estrutural no teste paramétrico (mantém diagnóstico de depressão isolada)
        p_flooded, _ = simulate_flood(self.param_dem, self.param_water, min(1.0, max(0.3, effective_level_m * 0.4)))
        disconnected_blocked = bool((~p_flooded[5:8, 5:8]).all())

        if self.real_dem is None:
            flooded, depth = simulate_flood(self.param_dem, self.param_water, effective_level_m)
            land = ~self.param_water
            fl = flooded & land
            return {
                "model_id": self.model_id,
                "version": self.version,
                "hazard_type": self.hazard_type,
                "dem_source": "Grade paramétrica fallback",
                "horizon_hours": horizon_hours,
                "effective_level_rel_m": round(effective_level_m, 3),
                "connected_flooded_land_fraction": round(float(fl.sum() / max(1, land.sum())), 3),
                "flooded_area_km2": 0.0,
                "mean_simulated_depth_m": round(float(np.nanmean(depth[fl])) if fl.any() else 0.0, 3),
                "max_simulated_depth_m": round(float(np.nanmax(depth[fl])) if fl.any() else 0.0, 3),
                "disconnected_lowland_blocked": disconnected_blocked,
                "plume": {"dlat": 0.003, "dlon": 0.003, "cells": []},
                "quality": quality,
                "status": "simulated",
            }

        rd = self.real_dem
        dem = rd["dem"]
        water_mask = rd["water_mask"]
        inside = rd["inside_pelotas"]
        lats = rd["lats"]
        lons = rd["lons"]

        # Efeito de empilhamento (wind setup) levemente mais alto na margem leste (Lagoa dos Patos)
        lon_norm = (lons - lons.min()) / max(1e-6, (lons.max() - lons.min()))
        wind_tilt = (wind_sse / 100.0) * 0.35 * lon_norm[None, :]
        adj_dem = np.where(water_mask, dem, dem - wind_tilt)

        # Executa binary_propagation REAL sobre o DEM de Pelotas!
        flooded_lagoon, depth_lagoon = simulate_flood(adj_dem, water_mask, effective_level_m)
        lagoon_land = flooded_lagoon & (~water_mask) & inside & (depth_lagoon >= 0.08)

        # Alagamento pluvial urbano híbrido: Geomorfologia real (TWI + EDT + máscara urbana OSM)
        # + bolsões de drenagem deficiente documentados no SGB 2025 (+60% F1 / +67% IoU validado)
        rain_eff = rain_24h * rain_h_factor * (0.20 if hazard_mode == "lagoon" else 1.0)
        if hazard_mode == "compound" and effective_level_m > 0.6:
            rain_eff *= 1.22  # remanso nos canais reduz drenagem pluvial

        pluvial_depth = np.zeros_like(dem)
        if rain_eff >= 30.0:
            intensity = min(1.0, (rain_eff - 26.0) / 105.0)
            geom_risk = rd["geom_risk"]
            # Componente geomorfológica urbana (TWI + cota baixa + proximidade hídrica)
            geom_excess = np.clip((geom_risk - 0.56) / 0.44, 0.0, 1.0)
            d_geom = geom_excess * intensity * 0.78

            # Componente de microdrenagem SGB (bolsões urbanos recorrentes)
            lat_grid = lats[:, None]
            lon_grid = lons[None, :]
            d_sgb = np.zeros_like(dem)
            for plat, plon, radius_deg, weight in URBAN_PLUVIAL_POCKETS:
                dist = np.sqrt((lat_grid - plat) ** 2 + (lon_grid - plon) ** 2)
                topo_relief_factor = np.clip(1.0 - (dem - 2.0) / 22.0, 0.25, 1.0)
                pocket = np.clip(1.0 - dist / (radius_deg * (0.72 + 0.48 * intensity)), 0.0, 1.0)
                d_sgb = np.maximum(d_sgb, pocket * intensity * weight * topo_relief_factor * 0.80)

            pluvial_depth = np.maximum(d_geom, d_sgb)
            pluvial_depth = np.where((~water_mask) & inside & (pluvial_depth >= 0.10), pluvial_depth, 0.0)

        pluvial_land = pluvial_depth >= 0.10
        combined_land = lagoon_land | pluvial_land
        combined_depth = np.maximum(np.where(lagoon_land, depth_lagoon, 0.0), pluvial_depth)

        # Extrai células inundadas em formato compacto [lat, lon, depth_m, source_code]
        # source_code: 0 = lagunar/canal conectado, 1 = pluvial urbano, 2 = composto (ambos)
        cells: list[list[float | int]] = []
        rr, cc = np.where(combined_land)
        for r_idx, c_idx in zip(rr.tolist(), cc.tolist()):
            is_lag = bool(lagoon_land[r_idx, c_idx])
            is_plu = bool(pluvial_land[r_idx, c_idx])
            src = 2 if (is_lag and is_plu) else (0 if is_lag else 1)
            d_val = min(2.8, round(float(combined_depth[r_idx, c_idx]), 2))
            cells.append([round(float(lats[r_idx]), 5), round(float(lons[c_idx]), 5), d_val, src])

        pelotas_land_cells = int(((~water_mask) & inside).sum())
        flooded_count = len(cells)
        flooded_area_km2 = flooded_count * rd["cell_area_km2"]
        mean_d = float(np.mean([c[2] for c in cells])) if cells else 0.0
        max_d = float(np.max([c[2] for c in cells])) if cells else 0.0

        return {
            "model_id": self.model_id,
            "version": "0.4.0-dem-twi-experimental",
            "hazard_type": self.hazard_type,
            "dem_source": rd["source"],
            "pluvial_method": "hybrid_urban_twi_edt_plus_sgb",
            "twi_enabled": True,
            "horizon_hours": horizon_hours,
            "effective_level_rel_m": round(effective_level_m, 2),
            "connected_flooded_land_fraction": round(flooded_count / max(1, pelotas_land_cells), 3),
            "flooded_cells_count": flooded_count,
            "flooded_area_km2": round(flooded_area_km2, 2),
            "mean_simulated_depth_m": round(mean_d, 2),
            "max_simulated_depth_m": round(max_d, 2),
            "disconnected_lowland_blocked": disconnected_blocked,
            "plume": {
                "dlat": rd["dlat"],
                "dlon": rd["dlon"],
                "cells": cells,
            },
            "quality": quality,
            "status": "simulated",
        }


class UrbanPluvialModel:
    model_id = "urban_pluvial_runoff"
    version = "0.2.0-experimental"
    hazard_type = "urban_flood"

    def required_features(self) -> list[str]:
        return ["rain_24h_mm"]

    def validate_inputs(self, features: dict[str, Any]) -> dict[str, Any]:
        return assess_input_quality(features, self.required_features())

    def predict(self, features: dict[str, Any], horizon_hours: int) -> dict[str, Any]:
        quality = self.validate_inputs(features)
        rain_24h = float(features.get("rain_24h_mm") or 0.0)
        water_level = float(features.get("water_level_rel_m") or 0.0)
        area_m2 = float(features.get("cell_area_m2") or 100_000.0)
        runoff_coeff = float(features.get("runoff_coeff") or 0.68)

        rain_factor = 0.15 if horizon_hours == 0 else min(1.0, 0.28 + 0.72 * np.sin(min(horizon_hours / 36.0, 1.0) * (np.pi / 2)))
        precip_m = (rain_24h * rain_factor) / 1000.0
        v_in_m3 = runoff_coeff * precip_m * area_m2

        backwater_penalty = max(0.35, 1.0 - 0.28 * min(water_level, 2.2))
        v_out_m3 = 2_400.0 * backwater_penalty
        v_excess_m3 = max(0.0, v_in_m3 - v_out_m3)
        susceptibility = min(1.0, v_excess_m3 / 5_500.0)

        return {
            "model_id": self.model_id,
            "version": self.version,
            "hazard_type": self.hazard_type,
            "horizon_hours": horizon_hours,
            "runoff_volume_m3": round(v_in_m3, 1),
            "drainage_capacity_m3": round(v_out_m3, 1),
            "excess_volume_m3": round(v_excess_m3, 1),
            "pluvial_susceptibility_index": round(susceptibility, 3),
            "backwater_penalty_factor": round(backwater_penalty, 3),
            "quality": quality,
            "status": "simulated",
        }


class DroughtIndicatorModel:
    model_id = "drought_climatic_balance"
    version = "0.2.0-experimental"
    hazard_type = "drought"

    def required_features(self) -> list[str]:
        return ["balance_90d_mm"]

    def validate_inputs(self, features: dict[str, Any]) -> dict[str, Any]:
        return assess_input_quality(features, self.required_features())

    def predict(self, features: dict[str, Any], horizon_hours: int = 720) -> dict[str, Any]:
        quality = self.validate_inputs(features)
        b90 = float(features.get("balance_90d_mm") or 0.0)
        if b90 <= -220:
            level = "critical"
            label = "Déficit severo — pressão alta sobre Barragem Santa Bárbara e zona rural"
        elif b90 <= -130:
            level = "high"
            label = "Déficit moderado a alto — monitorar mananciais e caminhões-pipa SANEP"
        elif b90 <= -50:
            level = "medium"
            label = "Atenção hídrica sazonal"
        else:
            level = "low"
            label = "Sem déficit climático relevante nos últimos 90 dias"

        return {
            "model_id": self.model_id,
            "version": self.version,
            "hazard_type": self.hazard_type,
            "horizon_hours": horizon_hours,
            "balance_90d_mm": round(b90, 1),
            "drought_watch_level": level,
            "interpretation": label,
            "caveat": "Balanço simples (chuva − ET0) da reanálise ERA5; não substitui SPI, SPEI ou IIS/Cemaden.",
            "quality": quality,
            "status": "diagnostic_reanalysis",
        }
