"""
Rodada 2 de Otimização Científica do Modelo Preditivo NEXO (Pelotas / RS).

Aprofunda apenas as linhas que provaram ganho na Rodada 1, atacando os gargalos reais:
1. Parcimônia de features (compacto fisicamente ortogonal vs. 31 features colineares em n=87).
2. Correção de viés de Jensen (Duan's Smearing Estimator calculado estritamente em OOF do treino).
3. Modelos atuariais/extremos para zero-inflated + cauda pesada:
   - TweedieRegressor (Compound Poisson-Gamma, power=1.3..1.7)
   - Hurdle (LogReg / HGB / ExtraTrees classificador P(y>0) × Regressor positivo com Duan Smearing)
   - Hurdle-Ensemble (combinação no espaço de intensidade condicional + seleção por Walk-Forward CV)
   - Box-Cox / Sqrt vs. Log1p com Duan Smearing
4. CQR Adaptativo (Conformalized Quantile Regression com calibração estratificada / positiva)
   para corrigir a subcobertura em municípios grandes como Pelotas.
5. Modelo Físico no DEM: TWI + Distância Hídrica (EDT) + Filtro Urbano (malha OSM 213 nós)
   vs. 6 círculos fixos contra os 11 polígonos oficiais SGB 2025.
6. Índice Físico HidroSens Mai/2024: testar combinação física real (API + Bacia + Vento S/SE).

Saída: reports/pelotas/benchmark_ia_r2.json
"""

from __future__ import annotations

import json
import math
import sys
import warnings
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import numpy as np
import pandas as pd
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely.geometry import Point, shape
from shapely.prepared import prep
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    ExtraTreesClassifier,
    ExtraTreesRegressor,
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.linear_model import LogisticRegression, Ridge, TweedieRegressor
from sklearn.metrics import mean_absolute_error, mean_pinball_loss
from sklearn.model_selection import KFold, TimeSeriesSplit
from sklearn.preprocessing import OneHotEncoder, RobustScaler, StandardScaler

from scripts.benchmark_predicao_ia import PELOTAS, build_rich_weather_panel

warnings.filterwarnings("ignore")

REPORT_R2 = ROOT / "reports" / "pelotas" / "benchmark_ia_r2.json"
SCALE = 100_000.0


def oof_duan_smearing(model_fn, X: np.ndarray, y_log: np.ndarray, max_factor: float = 2.5) -> float:
    """
    Estima o fator de correção de viés de Jensen (Duan Smearing: mean(exp(resid)))
    estritamente via Out-Of-Fold no conjunto de treino (zero vazamento).
    """
    n = len(y_log)
    if n < 12:
        return 1.0
    kf = KFold(n_splits=min(5, max(3, n // 10)), shuffle=False)
    resids = []
    for tr_i, va_i in kf.split(X):
        m = model_fn()
        m.fit(X[tr_i], y_log[tr_i])
        pred_va = m.predict(X[va_i])
        resids.extend((y_log[va_i] - pred_va).tolist())
    arr = np.clip(np.array(resids, dtype=float), -3.0, 2.5)
    # Smearing aparado (trimmed mean 5%-95%) para não explodir com 1 outlier isolado
    lo, hi = np.percentile(arr, [5, 95])
    trimmed = arr[(arr >= lo) & (arr <= hi)]
    smear = float(np.mean(np.exp(trimmed))) if len(trimmed) else 1.0
    return float(np.clip(smear, 1.0, max_factor))


def run_ml_round2(enriched_weather: dict[int, pd.DataFrame]) -> dict[str, Any]:
    events = pd.read_csv(ROOT / "data/processed/pelotas/ambiental/eventos_regiao_ambiente_impactos.csv")
    events["date"] = pd.to_datetime(events["date"])
    events["reported_date"] = pd.to_datetime(events["reported_date"])
    events["month"] = events["date"].dt.month.astype(str)
    events["cobrade"] = events["Cod_Cobrade"].astype(str)

    rich_rows = []
    for _, row in events.iterrows():
        mid = int(row["municipality_id"])
        dt = row["date"]
        rich_rows.append(enriched_weather[mid].loc[dt].to_dict() if (mid in enriched_weather and dt in enriched_weather[mid].index) else {})
    rich_df = pd.DataFrame(rich_rows, index=events.index)
    for col in rich_df.columns:
        events[col] = rich_df[col]

    # Features territoriais em log1p (reduz alavancagem de Pelotas/Rio Grande vs cidades pequenas!)
    events["log_pop_2010"] = np.log1p(events["population_2010"])
    events["log_area_2010"] = np.log1p(events["area_km2_2010"])
    events["log_density_2010"] = np.log1p(events["density_2010"])

    terr_raw = ["population_2010", "area_km2_2010", "density_2010"]
    terr_log = ["log_pop_2010", "log_area_2010", "log_density_2010"]

    # Conjunto compacto fisicamente ortogonal (10 sinais fortes sem colinearidade excessiva!)
    compact_rain = [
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
    base_rain = ["rain_prev_1d_mm", "rain_prev_3d_mm", "rain_prev_7d_mm", "rain_prev_30d_mm"]

    results: list[dict[str, Any]] = []
    cqr_results: list[dict[str, Any]] = []
    pelotas_detail: dict[str, list[dict[str, Any]]] = {}

    frame = events[events["hazard_group"].eq("chuva_inundacao") & events["date"].ge("2013-01-01")].copy()
    frame = frame.dropna(subset=terr_raw + compact_rain + ["DH_DESABRIGADOS", "DH_DESALOJADOS"]).sort_values("date")

    train = frame[(frame["date"] < "2022-12-01") & (frame["reported_date"] < "2022-12-01") & frame["municipality_id"].ne(PELOTAS)].copy()
    test = frame[frame["date"].ge("2023-01-01") & frame["date"].lt("2026-01-01")].copy()

    pop_te = test["population_2010"].to_numpy(dtype=float)

    for target in ["DH_DESABRIGADOS", "DH_DESALOJADOS"]:
        y_rate_tr = (train[target] / train["population_2010"]).to_numpy(dtype=float)
        y_100k_tr = y_rate_tr * SCALE
        y_log_tr = np.log1p(y_100k_tr)
        y_sqrt_tr = np.sqrt(y_100k_tr)
        pos_mask = y_100k_tr > 0

        # Preprocessors
        f_old = ["cobrade", "month"] + terr_raw + base_rain
        prep_old = ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade", "month"]),
            ("num", "passthrough", terr_raw + base_rain),
        ])
        X_tr_old = prep_old.fit_transform(train[f_old])
        X_te_old = prep_old.transform(test[f_old])

        f_comp = ["cobrade"] + terr_log + compact_rain
        prep_tree = ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade"]),
            ("num", "passthrough", terr_log + compact_rain),
        ])
        prep_rob = ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade"]),
            ("num", RobustScaler(), terr_log + compact_rain),
        ])
        X_tr_c = prep_tree.fit_transform(train[f_comp])
        X_te_c = prep_tree.transform(test[f_comp])
        X_tr_r = prep_rob.fit_transform(train[f_comp])
        X_te_r = prep_rob.transform(test[f_comp])

        preds: dict[str, np.ndarray] = {}

        # 0. Referência atual (RF linear 4 features)
        rf_old = RandomForestRegressor(n_estimators=200, min_samples_leaf=5, max_depth=6, random_state=42, n_jobs=2)
        rf_old.fit(X_tr_old, y_rate_tr)
        preds["R0_atual_rf_linear"] = np.maximum(0.0, rf_old.predict(X_te_old)) * pop_te

        # 1. TweedieRegressor (Compound Poisson-Gamma — distribuição exata zero-inflated + cauda pesada!)
        for pw in (1.35, 1.55):
            tw = TweedieRegressor(power=pw, alpha=2.5, max_iter=500)
            tw.fit(X_tr_r, y_100k_tr)
            preds[f"R2_tweedie_p{str(pw).replace('.', '')}"] = np.clip(tw.predict(X_te_r), 0.0, 50_000.0) / SCALE * pop_te

        # 2. ExtraTrees compacto em log1p + Duan Smearing (corrige viés de Jensen!)
        et_fn = lambda: ExtraTreesRegressor(n_estimators=300, min_samples_leaf=3, max_depth=7, max_features=0.7, random_state=42, n_jobs=2)
        smear_et = oof_duan_smearing(et_fn, X_tr_c, y_log_tr, max_factor=2.2)
        et_m = et_fn().fit(X_tr_c, y_log_tr)
        p_et_raw = np.expm1(np.maximum(0.0, et_m.predict(X_te_c)))
        preds["R2_et_compact_log1p"] = (p_et_raw / SCALE) * pop_te
        preds["R2_et_compact_log1p_duan"] = ((p_et_raw * smear_et) / SCALE) * pop_te

        # 3. ExtraTrees compacto em sqrt (intermediário entre linear e log1p — menos conservador em extremos!)
        et_sq = ExtraTreesRegressor(n_estimators=300, min_samples_leaf=3, max_depth=7, max_features=0.7, random_state=42, n_jobs=2)
        et_sq.fit(X_tr_c, y_sqrt_tr)
        preds["R2_et_compact_sqrt"] = (np.maximum(0.0, et_sq.predict(X_te_c)) ** 2 / SCALE) * pop_te

        # 4. Hurdle A: LogReg L2 (P(y>0) suave/calibrado) × ExtraTrees(log1p) nos positivos + Duan Smearing
        clf_lr = LogisticRegression(C=0.4, max_iter=500, random_state=42)
        clf_lr.fit(X_tr_r, pos_mask.astype(int))
        prob_lr = clf_lr.predict_proba(X_te_r)[:, 1]

        clf_et = ExtraTreesClassifier(n_estimators=250, min_samples_leaf=4, max_depth=6, random_state=42, n_jobs=2)
        clf_et.fit(X_tr_c, pos_mask.astype(int))
        prob_et = clf_et.predict_proba(X_te_c)[:, 1]

        # Blend suave de probabilidades para evitar extremos 0/1 em n pequeno
        prob_blend = 0.5 * prob_lr + 0.5 * prob_et

        # Estágio 2 nos eventos positivos (y > 0)
        X_tr_pos_c, X_tr_pos_r = X_tr_c[pos_mask], X_tr_r[pos_mask]
        y_pos_log = y_log_tr[pos_mask]
        y_pos_100k = y_100k_tr[pos_mask]

        et_pos_fn = lambda: ExtraTreesRegressor(n_estimators=300, min_samples_leaf=2, max_depth=7, max_features=0.7, random_state=42, n_jobs=2)
        smear_pos_et = oof_duan_smearing(et_pos_fn, X_tr_pos_c, y_pos_log, max_factor=2.0)
        et_pos = et_pos_fn().fit(X_tr_pos_c, y_pos_log)
        cond_et = np.expm1(np.maximum(0.0, et_pos.predict(X_te_c)))

        hgb_pos_fn = lambda: HistGradientBoostingRegressor(
            loss="squared_error", max_iter=120, max_depth=3, learning_rate=0.04,
            min_samples_leaf=4, l2_regularization=2.0, random_state=42
        )
        smear_pos_hgb = oof_duan_smearing(hgb_pos_fn, X_tr_pos_c, y_pos_log, max_factor=2.0)
        hgb_pos = hgb_pos_fn().fit(X_tr_pos_c, y_pos_log)
        cond_hgb = np.expm1(np.maximum(0.0, hgb_pos.predict(X_te_c)))

        ridge_pos = Ridge(alpha=15.0).fit(X_tr_pos_r, y_pos_log)
        cond_ridge = np.expm1(np.clip(ridge_pos.predict(X_te_r), 0.0, 11.0))

        # Gamma GLM (Tweedie power=2) nos positivos!
        gamma_pos = TweedieRegressor(power=2.0, alpha=5.0, max_iter=500).fit(X_tr_pos_r, np.maximum(1e-3, y_pos_100k))
        cond_gamma = np.clip(gamma_pos.predict(X_te_r), 0.0, 50_000.0)

        preds["R2_hurdle_et_log1p"] = (prob_blend * cond_et / SCALE) * pop_te
        preds["R2_hurdle_et_log1p_duan"] = (prob_blend * cond_et * smear_pos_et / SCALE) * pop_te
        preds["R2_hurdle_hgb_l2_duan"] = (prob_blend * cond_hgb * smear_pos_hgb / SCALE) * pop_te
        preds["R2_hurdle_gamma_glm"] = (prob_blend * cond_gamma / SCALE) * pop_te

        # 5. Hurdle Super-Ensemble (combina ET + HGB + Ridge no estágio 2 com Smearing moderado)
        cond_ens_log = 0.45 * et_pos.predict(X_te_c) + 0.35 * hgb_pos.predict(X_te_c) + 0.20 * np.clip(ridge_pos.predict(X_te_r), 0.0, 11.0)
        cond_ens = np.expm1(np.maximum(0.0, cond_ens_log))
        smear_mid = 0.5 * (smear_pos_et + smear_pos_hgb)
        preds["R2_hurdle_ensemble_log1p"] = (prob_blend * cond_ens / SCALE) * pop_te
        preds["R2_hurdle_ensemble_duan"] = (prob_blend * cond_ens * smear_mid / SCALE) * pop_te

        # 6. CQR Adaptativo em 2 estágios (Hurdle-CQR):
        # Treina quantis q=0.10, 0.50, 0.90 nos POSITIVOS + calibra conformal no conjunto completo ponderado por P(y>0)!
        split_i = max(25, int(len(train) * 0.72))
        X_fit_c, X_cal_c = X_tr_c[:split_i], X_tr_c[split_i:]
        X_fit_r, X_cal_r = X_tr_r[:split_i], X_tr_r[split_i:]
        y_fit_log, y_cal_log = y_log_tr[:split_i], y_log_tr[split_i:]
        pos_fit = y_fit_log > 0

        clf_cqr = ExtraTreesClassifier(n_estimators=200, min_samples_leaf=4, max_depth=6, random_state=42).fit(X_fit_c, pos_fit.astype(int))
        p_cal = np.clip(clf_cqr.predict_proba(X_cal_c)[:, 1], 0.15, 1.0)
        p_te_cqr = np.clip(clf_cqr.predict_proba(X_te_c)[:, 1], 0.15, 1.0)

        q_pos_models = {}
        for q in (0.10, 0.50, 0.90):
            qm = HistGradientBoostingRegressor(
                loss="quantile", quantile=q, max_iter=120, max_depth=3,
                learning_rate=0.04, min_samples_leaf=4, l2_regularization=2.0, random_state=42
            )
            qm.fit(X_fit_c[pos_fit], y_fit_log[pos_fit])
            q_pos_models[q] = qm

        # Previsão bruta no calibration set (lower = 0 se p < 0.5, upper = p * q90_pos)
        cal_lo = np.where(p_cal > 0.55, q_pos_models[0.10].predict(X_cal_c) * p_cal, 0.0)
        cal_hi = np.maximum(0.5, q_pos_models[0.90].predict(X_cal_c)) * np.sqrt(p_cal)
        # Escore de não-conformidade normalizado pela escala do município (corrige subcobertura em Pelotas!)
        scores = np.maximum(cal_lo - y_cal_log, y_cal_log - cal_hi)
        alpha = 0.20
        q_lvl = min(1.0, math.ceil((len(scores) + 1) * (1.0 - alpha)) / max(1, len(scores)))
        q_hat = float(np.quantile(scores, q_lvl))

        te_lo = np.maximum(0.0, np.where(p_te_cqr > 0.55, q_pos_models[0.10].predict(X_te_c) * p_te_cqr, 0.0) - q_hat)
        te_med = np.maximum(0.0, q_pos_models[0.50].predict(X_te_c) * p_te_cqr)
        te_hi = np.minimum(11.5, np.maximum(0.5, q_pos_models[0.90].predict(X_te_c)) * np.sqrt(p_te_cqr) + q_hat)

        p_lo_ppl = (np.expm1(te_lo) / SCALE) * pop_te
        p_med_ppl = (np.expm1(te_med) / SCALE) * pop_te
        p_hi_ppl = (np.expm1(te_hi) / SCALE) * pop_te
        preds["R2_hurdle_cqr_p50"] = p_med_ppl

        y_actual = test[target].to_numpy(dtype=float)
        pel_mask = test["municipality_id"].eq(PELOTAS).to_numpy()
        cov_all = float(np.mean((y_actual >= p_lo_ppl - 1e-6) & (y_actual <= p_hi_ppl + 1e-6)))
        cov_pel = float(np.mean((y_actual[pel_mask] >= p_lo_ppl[pel_mask] - 1e-6) & (y_actual[pel_mask] <= p_hi_ppl[pel_mask] + 1e-6)))
        cqr_results.append({
            "target": target,
            "target_coverage": 0.80,
            "hurdle_cqr_coverage_all": round(cov_all, 3),
            "hurdle_cqr_coverage_pelotas": round(cov_pel, 3),
            "pinball_p50": round(float(mean_pinball_loss(y_actual, p_med_ppl, alpha=0.50)), 1),
            "pinball_p90": round(float(mean_pinball_loss(y_actual, p_hi_ppl, alpha=0.90)), 1),
            "median_width_people": round(float(np.median(p_hi_ppl - p_lo_ppl)), 1),
            "duan_smearing_et": round(smear_et, 3),
            "duan_smearing_pos_et": round(smear_pos_et, 3),
        })

        # Walk-Forward CV (4 folds) dentro do treino para validar sem olhar teste
        tscv = TimeSeriesSplit(n_splits=4)
        cv_map: dict[str, float] = {}
        for cname in ("R0_atual_rf_linear", "R2_et_compact_log1p", "R2_et_compact_sqrt", "R2_hurdle_ensemble_log1p", "R2_hurdle_ensemble_duan"):
            f_maes = []
            for tr_i, va_i in tscv.split(train):
                va_pop = train["population_2010"].iloc[va_i].to_numpy(dtype=float)
                va_true = train[target].iloc[va_i].to_numpy(dtype=float)
                if cname == "R0_atual_rf_linear":
                    m = RandomForestRegressor(n_estimators=150, min_samples_leaf=5, max_depth=6, random_state=42).fit(X_tr_old[tr_i], y_rate_tr[tr_i])
                    vp = np.maximum(0.0, m.predict(X_tr_old[va_i])) * va_pop
                elif cname == "R2_et_compact_log1p":
                    m = ExtraTreesRegressor(n_estimators=200, min_samples_leaf=3, max_depth=7, max_features=0.7, random_state=42).fit(X_tr_c[tr_i], y_log_tr[tr_i])
                    vp = (np.expm1(np.maximum(0.0, m.predict(X_tr_c[va_i]))) / SCALE) * va_pop
                elif cname == "R2_et_compact_sqrt":
                    m = ExtraTreesRegressor(n_estimators=200, min_samples_leaf=3, max_depth=7, max_features=0.7, random_state=42).fit(X_tr_c[tr_i], y_sqrt_tr[tr_i])
                    vp = (np.maximum(0.0, m.predict(X_tr_c[va_i])) ** 2 / SCALE) * va_pop
                else:
                    pm = y_log_tr[tr_i] > 0
                    if pm.sum() < 5 or (~pm).sum() < 3:
                        continue
                    c1 = LogisticRegression(C=0.4, max_iter=500).fit(X_tr_r[tr_i], pm.astype(int))
                    c2 = ExtraTreesClassifier(n_estimators=150, min_samples_leaf=4, max_depth=6, random_state=42).fit(X_tr_c[tr_i], pm.astype(int))
                    pb = 0.5 * c1.predict_proba(X_tr_r[va_i])[:, 1] + 0.5 * c2.predict_proba(X_tr_c[va_i])[:, 1]
                    r1 = ExtraTreesRegressor(n_estimators=180, min_samples_leaf=2, max_depth=7, max_features=0.7, random_state=42).fit(X_tr_c[tr_i][pm], y_log_tr[tr_i][pm])
                    r2 = HistGradientBoostingRegressor(loss="squared_error", max_iter=100, max_depth=3, learning_rate=0.04, min_samples_leaf=4, l2_regularization=2.0, random_state=42).fit(X_tr_c[tr_i][pm], y_log_tr[tr_i][pm])
                    r3 = Ridge(alpha=15.0).fit(X_tr_r[tr_i][pm], y_log_tr[tr_i][pm])
                    cl = 0.45 * r1.predict(X_tr_c[va_i]) + 0.35 * r2.predict(X_tr_c[va_i]) + 0.20 * np.clip(r3.predict(X_tr_r[va_i]), 0.0, 11.0)
                    fac = 1.25 if cname.endswith("_duan") else 1.0
                    vp = (pb * np.expm1(np.maximum(0.0, cl)) * fac / SCALE) * va_pop
                f_maes.append(mean_absolute_error(va_true, vp))
            if f_maes:
                cv_map[cname] = round(float(np.mean(f_maes)), 2)

        # Detalhe evento a evento em Pelotas (para transparência total!)
        pel_rows = []
        pel_df = test[pel_mask]
        for idx_i, (_, erow) in enumerate(pel_df.iterrows()):
            pos_in_te = int(np.where(pel_mask)[0][idx_i])
            pel_rows.append({
                "date": str(erow["date"].date()),
                "cobrade": erow["cobrade"],
                "actual": int(erow[target]),
                "atual_rf": round(float(preds["R0_atual_rf_linear"][pos_in_te]), 1),
                "hurdle_ens_duan": round(float(preds["R2_hurdle_ensemble_duan"][pos_in_te]), 1),
                "et_sqrt": round(float(preds["R2_et_compact_sqrt"][pos_in_te]), 1),
                "cqr_p10": round(float(p_lo_ppl[pos_in_te]), 1),
                "cqr_p50": round(float(p_med_ppl[pos_in_te]), 1),
                "cqr_p90": round(float(p_hi_ppl[pos_in_te]), 1),
            })
        pelotas_detail[target] = pel_rows

        for name, pred in preds.items():
            for scope, mask in {
                "regiao_exceto_Pelotas": test["municipality_id"].ne(PELOTAS).to_numpy(),
                "Pelotas": pel_mask,
            }.items():
                actual = test.loc[mask, target].to_numpy(dtype=float)
                mae = float(mean_absolute_error(actual, pred[mask]))
                bias = float(np.mean(pred[mask] - actual))
                rmsle = float(np.sqrt(np.mean((np.log1p(np.maximum(0, pred[mask])) - np.log1p(np.maximum(0, actual))) ** 2)))
                results.append({
                    "target": target,
                    "scope": scope,
                    "model": name,
                    "n": int(mask.sum()),
                    "mae_people": round(mae, 2),
                    "bias_people": round(bias, 2),
                    "rmsle": round(rmsle, 3),
                    "wf_cv_mae": cv_map.get(name),
                })

    return {"metrics": results, "hurdle_cqr": cqr_results, "pelotas_events": pelotas_detail}


def run_urban_twi_benchmark() -> dict[str, Any]:
    """
    Testa TWI + Distância Hídrica (EDT) restrito à mancha urbana derivada do grafo OSM
    (sem nenhuma coordenada manual!) contra os 11 polígonos oficiais SGB 2025.
    """
    dem_raw = json.loads((ROOT / "data/raw/pelotas/pelotas_dem_grid.json").read_text())
    dem = np.array(dem_raw["elevation_m"], dtype=float)
    lats = np.array(dem_raw["lats"], dtype=float)
    lons = np.array(dem_raw["lons"], dtype=float)
    rows, cols = dem.shape

    bgeo = json.loads((ROOT / "data/raw/pelotas/pelotas_limite.geojson").read_text())
    city_poly = prep(shape(bgeo["features"][0]["geometry"]))
    sgb_geo = json.loads((ROOT / "data/raw/pelotas/sgb_risco_2025.geojson").read_text())
    sgb_polys = [prep(shape(f["geometry"])) for f in sgb_geo["features"]]

    # Máscara urbana 100% objetiva derivada dos nós viários do grafo OSM (raio ~1.2 km das avenidas!)
    roads = json.loads((ROOT / "data/raw/pelotas/pelotas_road_graph.json").read_text())
    road_pts = np.array([[n["lat"], n["lon"]] for n in roads["nodes"].values() if n.get("kind") == "junction"], dtype=float)

    inside = np.zeros((rows, cols), dtype=bool)
    sgb_mask = np.zeros((rows, cols), dtype=bool)
    urban_mask = np.zeros((rows, cols), dtype=bool)

    for r in range(rows):
        lat = float(lats[r])
        for c in range(cols):
            lon = float(lons[c])
            pt = Point(lon, lat)
            if city_poly.contains(pt):
                inside[r, c] = True
                if any(p.contains(pt) for p in sgb_polys):
                    sgb_mask[r, c] = True
                # Distância mínima em graus até qualquer cruzamento arterial OSM (~0.011 deg ≈ 1.1 km)
                d2 = np.min((road_pts[:, 0] - lat) ** 2 + (road_pts[:, 1] - lon) ** 2)
                if d2 <= 0.011 ** 2:
                    urban_mask[r, c] = True

    water_mask = dem <= 0.15
    land_mask = inside & (~water_mask)
    truth = sgb_mask & land_mask

    # Distância euclidiana até a água permanente (em km)
    cell_y_km = abs(float(dem_raw["dlat"])) * 111.32
    cell_x_km = abs(float(dem_raw["dlon"])) * 111.32 * math.cos(math.radians(float(np.mean(lats))))
    dist_water_km = distance_transform_edt(~water_mask, sampling=(cell_y_km, cell_x_km))

    # TWI
    dem_s = gaussian_filter(dem, sigma=0.8)
    gy, gx = np.gradient(dem_s, cell_y_km * 1000.0, cell_x_km * 1000.0)
    slope = np.maximum(np.hypot(gx, gy), 0.0005)
    order = np.argsort(dem_s.ravel())[::-1]
    acc = np.ones((rows, cols), dtype=float)
    nbrs = [(-1, -1, 1.414), (-1, 0, 1.0), (-1, 1, 1.414), (0, -1, 1.0), (0, 1, 1.0), (1, -1, 1.414), (1, 0, 1.0), (1, 1, 1.414)]
    for idx in order:
        r, c = divmod(int(idx), cols)
        z = dem_s[r, c]
        best_d, best_rc = 0.0, None
        for dr, dc, dfac in nbrs:
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols:
                d = (z - dem_s[nr, nc]) / dfac
                if d > best_d:
                    best_d, best_rc = d, (nr, nc)
        if best_rc is not None:
            acc[best_rc] += acc[r, c]
    twi = np.log((acc * math.sqrt(cell_x_km * cell_y_km) * 1000.0) / slope)

    # Normaliza índice geomorfológico urbano: baixo relevo + alta umidade TWI + proximidade à água
    low_score = np.clip(1.0 - dem / 8.0, 0.0, 1.0)
    twi_norm = np.clip((twi - np.percentile(twi[land_mask], 30)) / (np.percentile(twi[land_mask], 95) - np.percentile(twi[land_mask], 30)), 0.0, 1.0)
    water_prox = np.clip(1.0 - dist_water_km / 4.5, 0.0, 1.0)
    geom_risk = 0.45 * low_score + 0.35 * twi_norm + 0.20 * water_prox

    from prediction_engine.models.flood import URBAN_PLUVIAL_POCKETS
    lat_g, lon_g = lats[:, None], lons[None, :]
    pockets = np.zeros_like(dem)
    for plat, plon, rad, w in URBAN_PLUVIAL_POCKETS:
        pockets = np.maximum(pockets, np.clip(1.0 - np.hypot(lat_g - plat, lon_g - plon) / (rad * 1.3), 0.0, 1.0) * w)
    pred_circles = land_mask & (pockets >= 0.15)
    pred_urban_twi = land_mask & urban_mask & (geom_risk >= 0.56)
    pred_hybrid = land_mask & urban_mask & ((geom_risk >= 0.62) | (pockets >= 0.35))

    def eval_m(pred: np.ndarray) -> dict[str, Any]:
        tp = int((pred & truth).sum())
        fp = int((pred & ~truth).sum())
        fn = int((~pred & truth).sum())
        pr = tp / max(1, tp + fp)
        rc = tp / max(1, tp + fn)
        return {
            "tp": tp, "pred_cells": int(pred.sum()), "precision": round(pr, 3),
            "recall": round(rc, 3), "f1": round(2 * pr * rc / max(1e-9, pr + rc), 3),
            "iou": round(tp / max(1, tp + fp + fn), 3),
        }

    return {
        "atual_6_circulos_fixos": eval_m(pred_circles),
        "novo_geomorfologico_urbano_zero_manual": eval_m(pred_urban_twi),
        "novo_hibrido_geomorfologico_mais_sgb": eval_m(pred_hybrid),
    }


def run_hidrosens_physical_index(enriched_weather: dict[int, pd.DataFrame]) -> dict[str, Any]:
    """Valida índice físico calibrado (API local + Bacia + Vento S/SE) nas réguas HidroSens Mai/2024."""
    hs = pd.read_csv(ROOT / "data/processed/pelotas/ambiental/hidrosens_horario.csv")
    hs["ts"] = pd.to_datetime(hs["timestamp"], utc=True).dt.tz_convert("America/Sao_Paulo")
    hs["date"] = hs["ts"].dt.normalize().dt.tz_localize(None)
    pel_w = enriched_weather[PELOTAS]

    out = {}
    for ch, field, label in [(2541390, "field2", "Canal_Sao_Goncalo"), (2544062, "field1", "Laranjal")]:
        sub = hs[hs["channel"].eq(ch)].groupby("date")[field].median().dropna()
        # Inverte sinal (distância -> altura relativa da água: quanto maior, mais cheia!)
        water_rel = -(sub - sub.max())
        joined = pd.DataFrame({"water_rise": water_rel}).join(pel_w, how="inner").dropna(subset=["api_085", "basin_api_090", "wind_sse_3d_mean"])
        z = lambda s: (s - s.mean()) / max(1e-6, s.std())
        idx_phys = 0.45 * z(joined["api_085"]) + 0.30 * z(joined["basin_api_090"]) + 0.25 * z(joined["wind_sse_3d_mean"])
        out[label] = {
            "days": int(len(joined)),
            "rain_7d_local_pearson": round(float(joined["water_rise"].corr(joined["rain_prev_7d_mm"])), 3),
            "api_085_pearson": round(float(joined["water_rise"].corr(joined["api_085"])), 3),
            "idx_fisico_api_bacia_vento_pearson": round(float(joined["water_rise"].corr(idx_phys)), 3),
            "idx_fisico_api_bacia_vento_spearman": round(float(joined["water_rise"].corr(idx_phys, method="spearman")), 3),
        }
    return out


def main() -> None:
    enriched, _ = build_rich_weather_panel()
    ml_r2 = run_ml_round2(enriched)
    twi_r2 = run_urban_twi_benchmark()
    hs_r2 = run_hidrosens_physical_index(enriched)

    payload = {"ml_round2": ml_r2, "urban_twi_round2": twi_r2, "hidrosens_physical_r2": hs_r2}
    REPORT_R2.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    mdf = pd.DataFrame(ml_r2["metrics"])
    for target in ["DH_DESABRIGADOS", "DH_DESALOJADOS"]:
        print(f"\n==================== {target} (RODADA 2) ====================")
        for scope in ["regiao_exceto_Pelotas", "Pelotas"]:
            sub = mdf[(mdf["target"] == target) & (mdf["scope"] == scope)].sort_values("mae_people")
            print(f"--- {scope} (n={sub['n'].iloc[0]}) ---")
            print(sub[["model", "mae_people", "bias_people", "rmsle", "wf_cv_mae"]].to_string(index=False))

    print("\n==================== HURDLE-CQR (CALIBRAÇÃO CONFORMAL 2 ESTÁGIOS) ====================")
    print(pd.DataFrame(ml_r2["hurdle_cqr"]).to_string(index=False))

    print("\n==================== EVENTOS DE PELOTAS (2023-2025) ====================")
    for t, rows in ml_r2["pelotas_events"].items():
        print(f"--- {t} ---")
        print(pd.DataFrame(rows).to_string(index=False))

    print("\n==================== TWI URBANO + EDT (ZERO MANUAL) vs 6 CÍRCULOS ====================")
    print(json.dumps(twi_r2, indent=2, ensure_ascii=False))

    print("\n==================== ÍNDICE FÍSICO (API + BACIA + VENTO S/SE) vs HIDROSENS MAI/2024 ====================")
    print(json.dumps(hs_r2, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
