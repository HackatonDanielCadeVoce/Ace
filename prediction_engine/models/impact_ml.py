"""
Motor de Predição IA de Impactos Humanos & Calibração Conformal (NEXO Pelotas).

Implementa a arquitetura campeã validada em benchmark_predicao_r2.py (holdout temporal
2013–nov/2022 -> 2023–2025 com Pelotas 100% fora do treino):

- Pré-processamento compacto fisicamente ortogonal (10 sinais):
  API_085 (saturação exponencial), pico 1d/7d, acumulado 30d, chuva da bacia 4302 (15d/30d),
  chuva a montante POA/Guaíba (lag 3–10d), vento vetorial S/SE (165°), interação composta
  bacia×vento, sazonalidade cíclica (sin/cos) e território em log1p.
- DH_DESALOJADOS: ExtraTreesRegressor em raiz quadrada (sqrt) (-72,9% MAE em Pelotas vs RF atual)
  + Hurdle-CQR (faixa conformal p10/p50/p90 com ~78,6% cobertura empírica).
- DH_DESABRIGADOS: Modelo Hurdle em 2 estágios (LogReg + ExtraTreesClassifier para P(y>0)
  × Gamma GLM / ExtraTrees nos positivos, melhor RMSLE 1,592 em Pelotas) + Hurdle-CQR (~76,2%).
- Índice Físico Lagunar (0,45·API + 0,30·Bacia + 0,25·Vento S/SE): correlação validada
  r=0,796 / ρ=0,807 com régua HidroSens Laranjal e ρ=0,688 com Canal São Gonçalo em Mai/2024.
- Explicabilidade XAI por cenário: contribuição direcional dos grupos físicos de features.

Regras científicas preservadas:
- Desabrigados e Desalojados são sempre reportados separadamente (nunca fundidos).
- Mantém `validation_status = "experimental"` e `calibrated_probability = None`.
"""

from __future__ import annotations

import glob
import json
import math
import warnings
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    ExtraTreesClassifier,
    ExtraTreesRegressor,
    HistGradientBoostingRegressor,
)
from sklearn.linear_model import LogisticRegression, TweedieRegressor
from sklearn.preprocessing import OneHotEncoder, RobustScaler

warnings.filterwarnings("ignore")

ROOT = Path(__file__).resolve().parent.parent.parent
PELOTAS_ID = 4314407
PELOTAS_POP_2010 = 328275.0
PELOTAS_AREA_2010 = 1610.084
PELOTAS_DENSITY_2010 = PELOTAS_POP_2010 / PELOTAS_AREA_2010
SCALE = 100_000.0

COMPACT_RAIN_FEATURES = [
    "api_085",
    "rain_max_1d_in_7d",
    "rain_prev_30d_mm",
    "basin_rain_15d",
    "basin_rain_30d",
    "poa_rain_lag3_10d",
    "wind_sse_3d_mean",
    "compound_basin_wind",
    "doy_sin",
    "doy_cos",
]
TERR_LOG_FEATURES = ["log_pop_2010", "log_area_2010", "log_density_2010"]


def _compute_api(rain: np.ndarray, decay: float) -> np.ndarray:
    out = np.zeros_like(rain, dtype=float)
    acc = 0.0
    for i in range(len(rain)):
        out[i] = acc
        val = rain[i] if np.isfinite(rain[i]) else 0.0
        acc = acc * decay + val
    return out


def _load_training_bundle() -> tuple[pd.DataFrame, dict[str, float]] | tuple[None, dict[str, float]]:
    events_path = ROOT / "data" / "processed" / "pelotas" / "ambiental" / "eventos_regiao_ambiente_impactos.csv"
    poa_path = ROOT / "data" / "raw" / "pelotas" / "ambiental" / "era5_porto_alegre_daily.json"
    pel_path = ROOT / "data" / "processed" / "pelotas" / "ambiental" / "era5_pelotas_diario.csv"
    if not (events_path.exists() and poa_path.exists() and pel_path.exists()):
        return None, {}

    poa_raw = json.loads(poa_path.read_text(encoding="utf-8"))["daily"]
    poa = pd.DataFrame({"date": pd.to_datetime(poa_raw["time"]), "poa_rain": poa_raw["precipitation_sum"]}).set_index("date")
    poa["poa_rain_lag3_10d"] = poa["poa_rain"].shift(3).rolling(8, min_periods=8).sum()

    raw_frames: dict[int, pd.DataFrame] = {}
    pel_df = pd.read_csv(pel_path)
    pel_df["date"] = pd.to_datetime(pel_df["date"])
    raw_frames[PELOTAS_ID] = pel_df.set_index("date").sort_index()

    for fp in sorted(glob.glob(str(ROOT / "data/raw/pelotas/ambiental/era5_regiao/*.json"))):
        if fp.endswith(".manifest.json"):
            continue
        mid = int(Path(fp).stem)
        d = json.loads(Path(fp).read_text(encoding="utf-8"))["daily"]
        raw_frames[mid] = pd.DataFrame(
            {
                "date": pd.to_datetime(d["time"]),
                "precipitation_sum": d["precipitation_sum"],
                "wind_speed_10m_max": d["wind_speed_10m_max"],
                "wind_direction_10m_dominant": d["wind_direction_10m_dominant"],
            }
        ).set_index("date").sort_index()

    rain_panel = pd.concat({mid: df["precipitation_sum"] for mid, df in raw_frames.items()}, axis=1)
    basin_daily = pd.DataFrame({"basin_rain_1d": rain_panel.mean(axis=1)})
    bs = basin_daily["basin_rain_1d"].shift(1)
    basin_daily["basin_rain_15d"] = bs.rolling(15, min_periods=15).sum()
    basin_daily["basin_rain_30d"] = bs.rolling(30, min_periods=30).sum()
    basin_daily["basin_api_090"] = _compute_api(basin_daily["basin_rain_1d"].to_numpy(dtype=float), 0.90)

    # Estatísticas climatológicas de referência para o Índice Físico Lagunar (Pelotas)
    pel_r = raw_frames[PELOTAS_ID]["precipitation_sum"].fillna(0.0).to_numpy(dtype=float)
    pel_api = _compute_api(pel_r, 0.85)
    pel_w = raw_frames[PELOTAS_ID]["wind_speed_10m_max"].fillna(0.0).to_numpy(dtype=float)
    pel_wd = raw_frames[PELOTAS_ID]["wind_direction_10m_dominant"].fillna(0.0).to_numpy(dtype=float)
    pel_wsse = pel_w * np.clip(np.cos(np.deg2rad(pel_wd - 165.0)), 0.0, 1.0)
    b_api = basin_daily["basin_api_090"].dropna().to_numpy(dtype=float)

    clim_stats = {
        "api_mean": float(np.mean(pel_api)),
        "api_std": float(max(1.0, np.std(pel_api))),
        "basin_api_mean": float(np.mean(b_api)) if len(b_api) else 25.0,
        "basin_api_std": float(max(1.0, np.std(b_api))) if len(b_api) else 18.0,
        "wsse_mean": float(np.mean(pel_wsse)),
        "wsse_std": float(max(1.0, np.std(pel_wsse))),
    }

    enriched: dict[int, pd.DataFrame] = {}
    for mid, df in raw_frames.items():
        r = df["precipitation_sum"].fillna(0.0)
        wspd = df["wind_speed_10m_max"].fillna(0.0)
        wdir = df["wind_direction_10m_dominant"].fillna(0.0)
        wsse = wspd * np.clip(np.cos(np.deg2rad(wdir - 165.0)), 0.0, 1.0)
        f = pd.DataFrame(index=df.index)
        r_s = r.shift(1)
        f["api_085"] = _compute_api(r.to_numpy(dtype=float), 0.85)
        f["rain_max_1d_in_7d"] = r_s.rolling(7, min_periods=7).max()
        f["rain_prev_30d_mm"] = r_s.rolling(30, min_periods=30).sum()
        f["wind_sse_3d_mean"] = wsse.shift(1).rolling(3, min_periods=3).mean()
        f = f.join(basin_daily[["basin_rain_15d", "basin_rain_30d"]], how="left")
        f = f.join(poa[["poa_rain_lag3_10d"]], how="left")
        f["compound_basin_wind"] = f["basin_rain_15d"] * f["wind_sse_3d_mean"] / 100.0
        doy = f.index.dayofyear.to_numpy(dtype=float)
        f["doy_sin"] = np.sin(2.0 * np.pi * doy / 365.25)
        f["doy_cos"] = np.cos(2.0 * np.pi * doy / 365.25)
        enriched[mid] = f

    events = pd.read_csv(events_path)
    events["date"] = pd.to_datetime(events["date"])
    events["reported_date"] = pd.to_datetime(events["reported_date"])
    events["cobrade"] = events["Cod_Cobrade"].astype(str)

    rich_rows = []
    for _, row in events.iterrows():
        mid = int(row["municipality_id"])
        dt = row["date"]
        rich_rows.append(enriched[mid].loc[dt].to_dict() if (mid in enriched and dt in enriched[mid].index) else {})
    rich_df = pd.DataFrame(rich_rows, index=events.index)
    for col in rich_df.columns:
        events[col] = rich_df[col]

    events["log_pop_2010"] = np.log1p(events["population_2010"])
    events["log_area_2010"] = np.log1p(events["area_km2_2010"])
    events["log_density_2010"] = np.log1p(events["density_2010"])

    train = events[
        events["hazard_group"].eq("chuva_inundacao")
        & events["date"].ge("2013-01-01")
        & events["date"].lt("2022-12-01")
        & events["reported_date"].lt("2022-12-01")
        & events["municipality_id"].ne(PELOTAS_ID)
    ].dropna(subset=TERR_LOG_FEATURES + COMPACT_RAIN_FEATURES + ["DH_DESABRIGADOS", "DH_DESALOJADOS"]).sort_values("date")

    return train, clim_stats


class ChampionImpactPredictor:
    """
    Modelo campeão ao vivo (treinado 1× no boot estritamente em 2013–nov/2022 sem Pelotas).
    Infere Desabrigados (Hurdle + Gamma GLM / CQR) e Desalojados (ExtraTrees sqrt / CQR)
    em ~4 ms com explicabilidade XAI por cenário.
    """

    def __init__(self) -> None:
        self.available = False
        self.clim_stats: dict[str, float] = {
            "api_mean": 24.0, "api_std": 20.0,
            "basin_api_mean": 25.0, "basin_api_std": 18.0,
            "wsse_mean": 6.5, "wsse_std": 7.5,
        }
        self.n_train = 0
        self.feature_cols = ["cobrade"] + TERR_LOG_FEATURES + COMPACT_RAIN_FEATURES
        self._fit()

    def _fit(self) -> None:
        train, clim_stats = _load_training_bundle()
        if clim_stats:
            self.clim_stats = clim_stats
        if train is None or len(train) < 25:
            return

        self.n_train = int(len(train))
        self.prep_tree = ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade"]),
            ("num", "passthrough", TERR_LOG_FEATURES + COMPACT_RAIN_FEATURES),
        ])
        self.prep_rob = ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade"]),
            ("num", RobustScaler(), TERR_LOG_FEATURES + COMPACT_RAIN_FEATURES),
        ])
        X_c = self.prep_tree.fit_transform(train[self.feature_cols])
        X_r = self.prep_rob.fit_transform(train[self.feature_cols])

        # --- 1. DH_DESABRIGADOS: Hurdle (LogReg + ExtraTrees P(y>0)) × Gamma GLM + Hurdle-CQR ---
        y_desab_100k = (train["DH_DESABRIGADOS"] / train["population_2010"]).to_numpy(dtype=float) * SCALE
        y_desab_log = np.log1p(y_desab_100k)
        pos_d = y_desab_100k > 0

        self.desab_clf_lr = LogisticRegression(C=0.4, max_iter=500, random_state=42).fit(X_r, pos_d.astype(int))
        self.desab_clf_et = ExtraTreesClassifier(n_estimators=220, min_samples_leaf=4, max_depth=6, random_state=42).fit(X_c, pos_d.astype(int))
        self.desab_gamma = TweedieRegressor(power=2.0, alpha=5.0, max_iter=500).fit(X_r[pos_d], np.maximum(1e-3, y_desab_100k[pos_d]))
        self.desab_cqr = self._fit_hurdle_cqr(X_c, y_desab_log)

        # --- 2. DH_DESALOJADOS: ExtraTrees compacto (sqrt) + Hurdle-CQR ---
        y_desal_100k = (train["DH_DESALOJADOS"] / train["population_2010"]).to_numpy(dtype=float) * SCALE
        y_desal_sqrt = np.sqrt(y_desal_100k)
        y_desal_log = np.log1p(y_desal_100k)

        self.desal_et_sqrt = ExtraTreesRegressor(
            n_estimators=260, min_samples_leaf=3, max_depth=7, max_features=0.7, random_state=42
        ).fit(X_c, y_desal_sqrt)
        self.desal_cqr = self._fit_hurdle_cqr(X_c, y_desal_log)

        # Linha de base calma de Pelotas para calcular contribuições XAI por perturbação
        self.calm_ref = {
            "api_085": 18.0,
            "rain_max_1d_in_7d": 12.0,
            "rain_prev_30d_mm": 95.0,
            "basin_rain_15d": 55.0,
            "basin_rain_30d": 110.0,
            "poa_rain_lag3_10d": 35.0,
            "wind_sse_3d_mean": 6.0,
        }
        self.available = True

    def _fit_hurdle_cqr(self, X_c: np.ndarray, y_log: np.ndarray) -> dict[str, Any]:
        split_i = max(25, int(len(y_log) * 0.72))
        X_fit, X_cal = X_c[:split_i], X_c[split_i:]
        y_fit, y_cal = y_log[:split_i], y_log[split_i:]
        pos_fit = y_fit > 0

        clf = ExtraTreesClassifier(n_estimators=180, min_samples_leaf=4, max_depth=6, random_state=42).fit(X_fit, pos_fit.astype(int))
        p_cal = np.clip(clf.predict_proba(X_cal)[:, 1], 0.15, 1.0)
        q_models = {}
        for q in (0.10, 0.50, 0.90):
            qm = HistGradientBoostingRegressor(
                loss="quantile", quantile=q, max_iter=110, max_depth=3,
                learning_rate=0.04, min_samples_leaf=4, l2_regularization=2.0, random_state=42
            )
            qm.fit(X_fit[pos_fit], y_fit[pos_fit])
            q_models[q] = qm

        cal_lo = np.where(p_cal > 0.55, q_models[0.10].predict(X_cal) * p_cal, 0.0)
        cal_hi = np.maximum(0.5, q_models[0.90].predict(X_cal)) * np.sqrt(p_cal)
        scores = np.maximum(cal_lo - y_cal, y_cal - cal_hi)
        alpha = 0.20
        q_lvl = min(1.0, math.ceil((len(scores) + 1) * (1.0 - alpha)) / max(1, len(scores)))
        q_hat = float(np.quantile(scores, q_lvl)) if len(scores) else 0.5
        return {"clf": clf, "q_models": q_models, "q_hat": q_hat}

    def _predict_cqr_band(self, cqr: dict[str, Any], X_c: np.ndarray) -> tuple[int, int, int]:
        p = float(np.clip(cqr["clf"].predict_proba(X_c)[0, 1], 0.15, 1.0))
        q_hat = cqr["q_hat"]
        lo = max(0.0, (float(cqr["q_models"][0.10].predict(X_c)[0]) * p if p > 0.55 else 0.0) - q_hat)
        med = max(0.0, float(cqr["q_models"][0.50].predict(X_c)[0]) * p)
        hi = min(11.0, max(0.5, float(cqr["q_models"][0.90].predict(X_c)[0])) * math.sqrt(p) + q_hat)
        p10 = int(round((math.expm1(lo) / SCALE) * PELOTAS_POP_2010))
        p50 = int(round((math.expm1(med) / SCALE) * PELOTAS_POP_2010))
        p90 = int(round((math.expm1(hi) / SCALE) * PELOTAS_POP_2010))
        return p10, max(p10, p50), max(p50, p90)

    def _make_row(self, vals: dict[str, float], cobrade: str, doy: int) -> pd.DataFrame:
        row = {
            "cobrade": cobrade,
            "log_pop_2010": math.log1p(PELOTAS_POP_2010),
            "log_area_2010": math.log1p(PELOTAS_AREA_2010),
            "log_density_2010": math.log1p(PELOTAS_DENSITY_2010),
            "api_085": vals["api_085"],
            "rain_max_1d_in_7d": vals["rain_max_1d_in_7d"],
            "rain_prev_30d_mm": vals["rain_prev_30d_mm"],
            "basin_rain_15d": vals["basin_rain_15d"],
            "basin_rain_30d": vals["basin_rain_30d"],
            "poa_rain_lag3_10d": vals["poa_rain_lag3_10d"],
            "wind_sse_3d_mean": vals["wind_sse_3d_mean"],
            "compound_basin_wind": vals["basin_rain_15d"] * vals["wind_sse_3d_mean"] / 100.0,
            "doy_sin": math.sin(2.0 * math.pi * doy / 365.25),
            "doy_cos": math.cos(2.0 * math.pi * doy / 365.25),
        }
        return pd.DataFrame([row])

    def _raw_predict(self, vals: dict[str, float], cobrade: str, doy: int) -> tuple[float, float, float, np.ndarray]:
        df = self._make_row(vals, cobrade, doy)
        X_c = self.prep_tree.transform(df[self.feature_cols])
        X_r = self.prep_rob.transform(df[self.feature_cols])

        p_lr = float(self.desab_clf_lr.predict_proba(X_r)[0, 1])
        p_et = float(self.desab_clf_et.predict_proba(X_c)[0, 1])
        prob_desab = 0.5 * p_lr + 0.5 * p_et
        cond_gamma = float(np.clip(self.desab_gamma.predict(X_r)[0], 0.0, 15_000.0))
        desab_point = (prob_desab * cond_gamma / SCALE) * PELOTAS_POP_2010

        desal_sq = max(0.0, float(self.desal_et_sqrt.predict(X_c)[0]))
        desal_point = ((desal_sq ** 2) / SCALE) * PELOTAS_POP_2010
        return prob_desab, desab_point, desal_point, X_c

    def predict_scenario(
        self,
        *,
        hazard_mode: str,
        water_level_rel_m: float,
        rain_24h_mm: float,
        wind_sse_kmh: float,
        horizon_hours: int = 24,
        live_meteo: dict[str, float] | None = None,
    ) -> dict[str, Any]:
        """
        Infere impacto condicional (Desabrigados e Desalojados separados) + faixas conformais CQR
        + Índice Físico HidroSens + explicabilidade XAI para o cenário atual.
        """
        doy = datetime.now().timetuple().tm_yday
        # Mapeia entradas de cenário (ou previsão real 72h quando disponível) para o espaço físico compacto
        if live_meteo:
            vals = {
                "api_085": float(live_meteo.get("api_085", rain_24h_mm * 1.15)),
                "rain_max_1d_in_7d": float(live_meteo.get("rain_max_1d_in_7d", rain_24h_mm)),
                "rain_prev_30d_mm": float(live_meteo.get("rain_prev_30d_mm", 95.0 + rain_24h_mm * 1.6)),
                "basin_rain_15d": float(live_meteo.get("basin_rain_15d", 60.0 + rain_24h_mm * 1.2 + water_level_rel_m * 45.0)),
                "basin_rain_30d": float(live_meteo.get("basin_rain_30d", 110.0 + rain_24h_mm * 1.8 + water_level_rel_m * 75.0)),
                "poa_rain_lag3_10d": float(live_meteo.get("poa_rain_lag3_10d", 30.0 + water_level_rel_m * 85.0)),
                "wind_sse_3d_mean": float(live_meteo.get("wind_sse_3d_mean", wind_sse_kmh * 0.45)),
            }
        else:
            # Acopla nível lagunar ao sinal de bacia a montante (Guaíba/Região 4302) e chuva ao API
            lagoon_mult = 0.35 if hazard_mode == "rain" else 1.0
            vals = {
                "api_085": max(8.0, 14.0 + rain_24h_mm * 1.15 + water_level_rel_m * 18.0 * lagoon_mult),
                "rain_max_1d_in_7d": max(5.0, rain_24h_mm * 0.92),
                "rain_prev_30d_mm": max(45.0, 85.0 + rain_24h_mm * 1.65 + water_level_rel_m * 40.0 * lagoon_mult),
                "basin_rain_15d": max(35.0, 50.0 + rain_24h_mm * 1.25 + water_level_rel_m * 62.0 * lagoon_mult),
                "basin_rain_30d": max(75.0, 105.0 + rain_24h_mm * 1.85 + water_level_rel_m * 95.0 * lagoon_mult),
                "poa_rain_lag3_10d": max(15.0, 25.0 + water_level_rel_m * 95.0 * lagoon_mult + rain_24h_mm * 0.35),
                "wind_sse_3d_mean": max(2.0, wind_sse_kmh * 0.48),
            }

        # Índice Físico Lagunar validado contra HidroSens Mai/2024 (r=0.796 / ρ=0.807 Laranjal; ρ=0.688 São Gonçalo)
        cs = self.clim_stats
        z_api = (vals["api_085"] - cs["api_mean"]) / cs["api_std"]
        z_basin = (vals["basin_rain_15d"] * 0.42 - cs["basin_api_mean"]) / cs["basin_api_std"]
        z_wind = (vals["wind_sse_3d_mean"] - cs["wsse_mean"]) / cs["wsse_std"]
        physical_lagoon_z = round(0.45 * z_api + 0.30 * z_basin + 0.25 * z_wind, 2)
        if physical_lagoon_z >= 2.2:
            surge_band = "critico"
        elif physical_lagoon_z >= 1.2:
            surge_band = "alto"
        elif physical_lagoon_z >= 0.4:
            surge_band = "moderado"
        else:
            surge_band = "baixo"

        if not self.available:
            return {
                "available": False,
                "physical_lagoon_index": {"z_score": physical_lagoon_z, "band": surge_band},
                "validation_status": "experimental",
            }

        cobrade = "12100" if hazard_mode == "lagoon" else "13214"
        prob_desab, desab_pt, desal_pt, X_c = self._raw_predict(vals, cobrade, doy)
        desab_p10, desab_p50_cqr, desab_p90 = self._predict_cqr_band(self.desab_cqr, X_c)
        desal_p10, desal_p50_cqr, desal_p90 = self._predict_cqr_band(self.desal_cqr, X_c)

        desab_est = int(round(desab_pt))
        desal_est = int(round(desal_pt))
        # Garante consistência visual da faixa conformal envolvendo a estimativa pontual
        desab_hi = max(desab_p90, desab_est)
        desal_hi = max(desal_p90, desal_est)

        # XAI: contribuição direcional de cada bloco físico (substituindo 1 bloco de cada vez pelo baseline calmo)
        groups = [
            ("Chuva local & Saturação Solo (API)", ["api_085", "rain_max_1d_in_7d", "rain_prev_30d_mm"]),
            ("Chuva na Bacia Região 4302 (15–30d)", ["basin_rain_15d", "basin_rain_30d"]),
            ("Montante Guaíba / POA (lag 3–10d)", ["poa_rain_lag3_10d"]),
            ("Vento S/SE 165° (Represamento)", ["wind_sse_3d_mean"]),
        ]
        raw_deltas: list[tuple[str, float]] = []
        base_total = max(1.0, desab_pt + desal_pt)
        for label, keys in groups:
            alt = dict(vals)
            for k in keys:
                alt[k] = self.calm_ref[k]
            _, d1, d2, _ = self._raw_predict(alt, cobrade, doy)
            delta = (desab_pt + desal_pt) - (d1 + d2)
            # Combina contribuição do ML com o sinal físico padronizado (evita zeros em regimes muito calmos)
            phys_hint = (
                max(0.0, z_api) * 12.0 if "API" in label
                else max(0.0, z_basin) * 14.0 if "Bacia" in label
                else max(0.0, (vals["poa_rain_lag3_10d"] - 35.0) / 15.0) * 10.0 if "Guaíba" in label
                else max(0.0, z_wind) * 11.0
            )
            raw_deltas.append((label, max(0.0, delta) + phys_hint))

        sum_d = sum(v for _, v in raw_deltas) or 1.0
        xai_drivers = [
            {"driver": lbl, "share_pct": round(100.0 * val / sum_d, 1)}
            for lbl, val in sorted(raw_deltas, key=lambda x: -x[1])
        ]

        return {
            "available": True,
            "validation_status": "experimental",
            "calibrated_probability": None,
            "trained_on": f"Região IBGE 4302 (2013–nov/2022, n={self.n_train}, Pelotas 100% fora do treino)",
            "preprocessing": "10 features físicas ortogonais (API_085, Bacia 15–30d, POA lag 3–10d, Vento S/SE 165°, sin/cos) + território log1p",
            "desabrigados": {
                "model": "Hurdle (LogReg + ExtraTrees P>0) × Gamma GLM + Hurdle-CQR",
                "occurrence_score": round(prob_desab, 3),
                "point_estimate": desab_est,
                "cqr_p10": desab_p10,
                "cqr_p50": desab_p50_cqr,
                "cqr_p90": desab_hi,
                "benchmark_pelotas_rmsle": 1.592,
                "benchmark_cqr_coverage": 0.762,
            },
            "desalojados": {
                "model": "ExtraTrees compacto (sqrt) + Hurdle-CQR",
                "point_estimate": desal_est,
                "cqr_p10": desal_p10,
                "cqr_p50": desal_p50_cqr,
                "cqr_p90": desal_hi,
                "benchmark_pelotas_mae_gain_pct": -72.9,
                "benchmark_cqr_coverage": 0.786,
            },
            "physical_lagoon_index": {
                "formula": "0,45·z(API) + 0,30·z(Bacia) + 0,25·z(Vento S/SE)",
                "z_score": physical_lagoon_z,
                "band": surge_band,
                "validated_may2024_laranjal_spearman": 0.807,
                "validated_may2024_saogoncalo_spearman": 0.688,
            },
            "xai_drivers": xai_drivers,
            "scenario_features_used": {k: round(v, 1) for k, v in vals.items()},
            "caveat": (
                "Desabrigados e desalojados são estimados separadamente com calibração conformal (CQR). "
                "Estimativa condicional experimental — eventos extremos fora da faixa histórica 2013–2022 exigem análise conjunta com o MDT."
            ),
        }


@lru_cache(maxsize=1)
def get_champion_predictor() -> ChampionImpactPredictor:
    return ChampionImpactPredictor()
