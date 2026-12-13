"""
Integração gratuita de Previsão Meteorológica Real de 72h (Open-Meteo Forecast API,
zero API key) para Pelotas + Montante Guaíba/Porto Alegre, convertendo chuva horária,
histórico recente de 30 dias e vento vetorial S/SE (165°) diretamente nos parâmetros
do Motor Preditivo NEXO.

Inclui cache em memória (15 min) e fallback offline automático (usando a última janela
do ERA5 local) para que o sistema nunca quebre sem internet.
"""

from __future__ import annotations

import math
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import requests

ROOT = Path(__file__).resolve().parent.parent.parent
ERA5_PELOTAS_CSV = ROOT / "data" / "processed" / "pelotas" / "ambiental" / "era5_pelotas_diario.csv"

OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
PELOTAS_COORD = (-31.7654, -52.3376)
POA_COORD = (-30.0346, -51.2177)

_CACHE: dict[str, Any] = {"ts": 0.0, "payload": None}
_CACHE_TTL_SEC = 900.0  # 15 minutos


def _compute_api_last(rain: np.ndarray, decay: float = 0.85) -> float:
    acc = 0.0
    for val in rain:
        v = float(val) if np.isfinite(val) else 0.0
        acc = acc * decay + v
    return acc


def _offline_fallback(reason: str) -> dict[str, Any]:
    """Fallback determinístico usando os últimos 30 dias reais do ERA5 Pelotas."""
    rain_24h, rain_72h, wind_sse, api_val, rain_30d, bal_30d = 18.0, 42.0, 22.0, 28.0, 115.0, -15.0
    ref_date = "ERA5 local"
    if ERA5_PELOTAS_CSV.exists():
        df = pd.read_csv(ERA5_PELOTAS_CSV).tail(35)
        r = df["precipitation_sum"].fillna(0.0).to_numpy(dtype=float)
        et0 = df["et0_fao_evapotranspiration"].fillna(0.0).to_numpy(dtype=float)
        w = df["wind_speed_10m_max"].fillna(0.0).to_numpy(dtype=float)
        wd = df["wind_direction_10m_dominant"].fillna(0.0).to_numpy(dtype=float)
        wsse = w * np.clip(np.cos(np.deg2rad(wd - 165.0)), 0.0, 1.0)
        rain_24h = float(np.max(r[-3:]))
        rain_72h = float(np.sum(r[-3:]))
        wind_sse = float(np.max(wsse[-3:]))
        api_val = _compute_api_last(r[-30:], 0.85)
        rain_30d = float(np.sum(r[-30:]))
        bal_30d = float(np.sum(r[-30:] - et0[-30:]))
        ref_date = str(df["date"].iloc[-1])

    est_level = round(float(np.clip(0.25 + api_val / 110.0 + wind_sse / 115.0, 0.2, 2.2)), 2)
    return {
        "source": "offline_era5_fallback",
        "source_label": f"Fallback offline (última janela ERA5 {ref_date})",
        "live_online": False,
        "fallback_reason": reason,
        "fetched_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "recommended_simulation": {
            "hazard_mode": "compound" if (est_level >= 0.9 and rain_24h >= 40) else ("lagoon" if est_level >= 1.1 else "rain"),
            "water_level_rel_m": est_level,
            "rain_24h_mm": round(rain_24h, 1),
            "wind_sse_kmh": round(wind_sse, 1),
            "horizon_hours": 24,
        },
        "summary_72h": {
            "pelotas_rain_24h_peak_mm": round(rain_24h, 1),
            "pelotas_rain_72h_total_mm": round(rain_72h, 1),
            "pelotas_wind_sse_peak_kmh": round(wind_sse, 1),
            "pelotas_api_085": round(api_val, 1),
            "pelotas_rain_30d_mm": round(rain_30d, 1),
            "poa_upstream_rain_10d_mm": round(rain_30d * 0.45, 1),
            "balance_30d_mm": round(bal_30d, 1),
            "estimated_water_level_rel_m": est_level,
        },
        "live_meteo_features": {
            "api_085": round(api_val, 1),
            "rain_max_1d_in_7d": round(rain_24h, 1),
            "rain_prev_30d_mm": round(rain_30d, 1),
            "basin_rain_15d": round(rain_30d * 0.55, 1),
            "basin_rain_30d": round(rain_30d, 1),
            "poa_rain_lag3_10d": round(rain_30d * 0.40, 1),
            "wind_sse_3d_mean": round(wind_sse * 0.55, 1),
        },
    }


def fetch_live_pelotas_forecast(force_refresh: bool = False) -> dict[str, Any]:
    """
    Busca previsão real 72h + últimos 30 dias de Pelotas e Porto Alegre (montante Guaíba)
    na Open-Meteo Forecast API (gratuita, sem chave).
    """
    now = time.time()
    if not force_refresh and _CACHE["payload"] is not None and (now - _CACHE["ts"]) < _CACHE_TTL_SEC:
        return _CACHE["payload"]

    try:
        pel_resp = requests.get(
            OPEN_METEO_FORECAST_URL,
            params={
                "latitude": PELOTAS_COORD[0],
                "longitude": PELOTAS_COORD[1],
                "daily": "precipitation_sum,et0_fao_evapotranspiration,wind_speed_10m_max,wind_direction_10m_dominant",
                "past_days": 30,
                "forecast_days": 3,
                "timezone": "America/Sao_Paulo",
            },
            timeout=6,
        )
        poa_resp = requests.get(
            OPEN_METEO_FORECAST_URL,
            params={
                "latitude": POA_COORD[0],
                "longitude": POA_COORD[1],
                "daily": "precipitation_sum",
                "past_days": 15,
                "forecast_days": 3,
                "timezone": "America/Sao_Paulo",
            },
            timeout=6,
        )
        if pel_resp.status_code != 200 or poa_resp.status_code != 200:
            return _offline_fallback(f"HTTP {pel_resp.status_code}/{poa_resp.status_code}")

        pd_daily = pel_resp.json()["daily"]
        poa_daily = poa_resp.json()["daily"]

        dates = pd_daily["time"]
        r = np.array([v if v is not None else 0.0 for v in pd_daily["precipitation_sum"]], dtype=float)
        et0 = np.array([v if v is not None else 0.0 for v in pd_daily["et0_fao_evapotranspiration"]], dtype=float)
        w = np.array([v if v is not None else 0.0 for v in pd_daily["wind_speed_10m_max"]], dtype=float)
        wd = np.array([v if v is not None else 0.0 for v in pd_daily["wind_direction_10m_dominant"]], dtype=float)
        wsse = w * np.clip(np.cos(np.deg2rad(wd - 165.0)), 0.0, 1.0)

        poa_r = np.array([v if v is not None else 0.0 for v in poa_daily["precipitation_sum"]], dtype=float)

        # Últimos 3 registros são a previsão real de 72h (hoje, +24h, +48h)
        fc_r = r[-3:]
        fc_wsse = wsse[-3:]
        past_r = r[:-3]

        rain_24h_peak = float(np.max(fc_r))
        rain_72h_total = float(np.sum(fc_r))
        wind_sse_peak = float(np.max(fc_wsse))
        wind_sse_3d_mean = float(np.mean(fc_wsse))

        api_val = _compute_api_last(r[-31:], 0.85)
        rain_30d = float(np.sum(past_r[-30:])) if len(past_r) >= 1 else float(np.sum(r))
        rain_15d = float(np.sum(r[-15:]))
        bal_30d = float(np.sum(r[-30:] - et0[-30:]))
        poa_lag3_10d = float(np.sum(poa_r[-13:-5])) if len(poa_r) >= 13 else float(np.sum(poa_r[:-3]))
        poa_10d = float(np.sum(poa_r[-10:]))

        # Estimativa física do nível lagunar relativo combinando API + montante Guaíba + vento S/SE
        est_level = float(
            np.clip(
                0.20 + (api_val / 115.0) * 0.75 + (poa_lag3_10d / 180.0) * 0.85 + (wind_sse_peak / 95.0) * 0.55,
                0.15,
                2.40,
            )
        )
        est_level = round(est_level, 2)

        if est_level >= 1.0 and rain_24h_peak >= 35.0:
            hmode = "compound"
        elif est_level >= 1.05:
            hmode = "lagoon"
        else:
            hmode = "compound" if rain_24h_peak >= 25.0 else "rain"

        payload = {
            "source": "open_meteo_forecast_live",
            "source_label": f"Open-Meteo Forecast 72h (Pelotas + Guaíba • {dates[-3]} a {dates[-1]})",
            "live_online": True,
            "fetched_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
            "forecast_days": [
                {
                    "date": dates[-3 + i],
                    "rain_mm": round(float(fc_r[i]), 1),
                    "wind_max_kmh": round(float(w[-3 + i]), 1),
                    "wind_sse_kmh": round(float(fc_wsse[i]), 1),
                }
                for i in range(3)
            ],
            "recommended_simulation": {
                "hazard_mode": hmode,
                "water_level_rel_m": est_level,
                "rain_24h_mm": round(rain_24h_peak, 1),
                "wind_sse_kmh": round(wind_sse_peak, 1),
                "horizon_hours": 24,
            },
            "summary_72h": {
                "pelotas_rain_24h_peak_mm": round(rain_24h_peak, 1),
                "pelotas_rain_72h_total_mm": round(rain_72h_total, 1),
                "pelotas_wind_sse_peak_kmh": round(wind_sse_peak, 1),
                "pelotas_api_085": round(api_val, 1),
                "pelotas_rain_30d_mm": round(rain_30d, 1),
                "poa_upstream_rain_10d_mm": round(poa_10d, 1),
                "balance_30d_mm": round(bal_30d, 1),
                "estimated_water_level_rel_m": est_level,
            },
            "live_meteo_features": {
                "api_085": round(api_val, 1),
                "rain_max_1d_in_7d": round(float(np.max(r[-7:])), 1),
                "rain_prev_30d_mm": round(rain_30d, 1),
                "basin_rain_15d": round(rain_15d, 1),
                "basin_rain_30d": round(rain_30d, 1),
                "poa_rain_lag3_10d": round(poa_lag3_10d, 1),
                "wind_sse_3d_mean": round(wind_sse_3d_mean, 1),
            },
        }
        _CACHE["ts"] = now
        _CACHE["payload"] = payload
        return payload
    except Exception as exc:
        return _offline_fallback(str(exc))
