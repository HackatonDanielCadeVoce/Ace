"""
Benchmark científico comparativo de melhorias no Modelo Preditivo NEXO (Pelotas / RS).

Testa rigorosamente (sem vazamento temporal e com Pelotas 100% fora do treino):
1. Pré-processamento hidrometeorológico (API decaimento exponencial, bacia regional 4302,
   chuva a montante POA/Guaíba com lag físico, vento vetorial S/SE 165°, interações compostas,
   sazonalidade cíclica e Z-score causal).
2. Algoritmos de IA para dados zero-inflated e cauda pesada:
   - Baseline atual: taxa_media_por_tipo e rf_contexto_ambiente
   - rf_rich_features (isola ganho do pré-processamento)
   - hgb_log1p_rich (HistGradientBoostingRegressor em log1p)
   - hurdle_hgb_log1p (2 estágios: classificação P(y>0) × regressão log1p nos positivos)
   - extratrees_log1p_rich e ridge_log1p_rich
   - ensemble_blend_log1p (média ponderada HGB + ExtraTrees + Ridge em log1p)
   - hgb_quantile_cqr (Regressão Quantílica p10/p50/p90 + Split Conformal Prediction)
3. Modelo físico no MDT: TWI (Topographic Wetness Index) derivado direto do DEM vs.
   6 bolsões fixos comparados contra os 11 polígonos oficiais SGB 2025 (IoU / Recall / F1).
4. Validação física em Maio/2024: correlação do índice composto (Guaíba + Bacia + Vento S/SE)
   com as leituras horárias reais das réguas HidroSens (Canal São Gonçalo e Laranjal).

Saída: reports/pelotas/benchmark_ia.json
"""

from __future__ import annotations

import glob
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
from scipy.ndimage import gaussian_filter
from shapely.geometry import Point, shape
from shapely.prepared import prep
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import ExtraTreesRegressor, HistGradientBoostingClassifier, HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_pinball_loss
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

warnings.filterwarnings("ignore")

PELOTAS = 4314407
REPORT_OUT = ROOT / "reports" / "pelotas" / "benchmark_ia.json"


def compute_api(rain: np.ndarray, decay: float) -> np.ndarray:
    """Antecedent Precipitation Index (estritamente causal: termina em d-1)."""
    out = np.zeros_like(rain, dtype=float)
    acc = 0.0
    for i in range(len(rain)):
        out[i] = acc
        val = rain[i] if np.isfinite(rain[i]) else 0.0
        acc = acc * decay + val
    return out


def build_rich_weather_panel() -> tuple[dict[int, pd.DataFrame], pd.DataFrame]:
    """Constrói painel diário hidrometeorológico rico para os 24 municípios da Região 4302 + POA."""
    # 1. Porto Alegre (montante Guaíba)
    poa_raw = json.loads((ROOT / "data/raw/pelotas/ambiental/era5_porto_alegre_daily.json").read_text())["daily"]
    poa = pd.DataFrame({"date": pd.to_datetime(poa_raw["time"]), "poa_rain": poa_raw["precipitation_sum"]}).set_index("date")
    poa_shift = poa["poa_rain"].shift(1)
    poa["poa_rain_7d"] = poa_shift.rolling(7, min_periods=7).sum()
    poa["poa_rain_15d"] = poa_shift.rolling(15, min_periods=15).sum()
    poa["poa_rain_30d"] = poa_shift.rolling(30, min_periods=30).sum()
    # Defasagem física (3 a 10 dias antes) para o tempo de deslocamento Guaíba -> Lagoa dos Patos
    poa["poa_rain_lag3_10d"] = poa["poa_rain"].shift(3).rolling(8, min_periods=8).sum()
    poa["poa_api_092"] = compute_api(poa["poa_rain"].to_numpy(dtype=float), 0.92)

    # 2. Carrega todos os 24 municípios (23 em era5_regiao + Pelotas)
    raw_frames: dict[int, pd.DataFrame] = {}
    pel_df = pd.read_csv(ROOT / "data/processed/pelotas/ambiental/era5_pelotas_diario.csv")
    pel_df["date"] = pd.to_datetime(pel_df["date"])
    raw_frames[PELOTAS] = pel_df.set_index("date").sort_index()

    for fp in sorted(glob.glob(str(ROOT / "data/raw/pelotas/ambiental/era5_regiao/*.json"))):
        if fp.endswith(".manifest.json"):
            continue
        mid = int(Path(fp).stem)
        d = json.loads(Path(fp).read_text())["daily"]
        df = pd.DataFrame(
            {
                "date": pd.to_datetime(d["time"]),
                "precipitation_sum": d["precipitation_sum"],
                "et0_fao_evapotranspiration": d["et0_fao_evapotranspiration"],
                "wind_speed_10m_max": d["wind_speed_10m_max"],
                "wind_direction_10m_dominant": d["wind_direction_10m_dominant"],
            }
        ).set_index("date").sort_index()
        raw_frames[mid] = df

    # 3. Chuva média espacial da Bacia / Região 4302 (24 municípios)
    rain_panel = pd.concat({mid: df["precipitation_sum"] for mid, df in raw_frames.items()}, axis=1)
    basin_daily = pd.DataFrame({"basin_rain_1d": rain_panel.mean(axis=1)})
    bs = basin_daily["basin_rain_1d"].shift(1)
    basin_daily["basin_rain_7d"] = bs.rolling(7, min_periods=7).sum()
    basin_daily["basin_rain_15d"] = bs.rolling(15, min_periods=15).sum()
    basin_daily["basin_rain_30d"] = bs.rolling(30, min_periods=30).sum()
    basin_daily["basin_api_090"] = compute_api(basin_daily["basin_rain_1d"].to_numpy(dtype=float), 0.90)

    # 4. Features ricas causais (terminando em d-1) para cada município
    enriched: dict[int, pd.DataFrame] = {}
    for mid, df in raw_frames.items():
        r = df["precipitation_sum"].fillna(0.0)
        et0 = df["et0_fao_evapotranspiration"].fillna(0.0)
        bal = r - et0
        wspd = df["wind_speed_10m_max"].fillna(0.0)
        wdir = df["wind_direction_10m_dominant"].fillna(0.0)
        # Projeção vetorial do vento no eixo S/SE (165°) que represa a Lagoa dos Patos
        sse_cos = np.clip(np.cos(np.deg2rad(wdir - 165.0)), 0.0, 1.0)
        wind_sse = wspd * sse_cos

        f = pd.DataFrame(index=df.index)
        r_s = r.shift(1)
        b_s = bal.shift(1)
        ws_s = wind_sse.shift(1)
        wmax_s = wspd.shift(1)

        f["rain_prev_1d_mm"] = r_s
        f["rain_prev_3d_mm"] = r_s.rolling(3, min_periods=3).sum()
        f["rain_prev_7d_mm"] = r_s.rolling(7, min_periods=7).sum()
        f["rain_prev_15d_mm"] = r_s.rolling(15, min_periods=15).sum()
        f["rain_prev_30d_mm"] = r_s.rolling(30, min_periods=30).sum()
        f["rain_prev_90d_mm"] = r_s.rolling(90, min_periods=90).sum()
        f["rain_prev_180d_mm"] = r_s.rolling(180, min_periods=180).sum()
        f["rain_max_1d_in_7d"] = r_s.rolling(7, min_periods=7).max()

        f["api_085"] = compute_api(r.to_numpy(dtype=float), 0.85)
        f["api_093"] = compute_api(r.to_numpy(dtype=float), 0.93)

        f["balance_prev_7d_mm"] = b_s.rolling(7, min_periods=7).sum()
        f["balance_prev_30d_mm"] = b_s.rolling(30, min_periods=30).sum()
        f["balance_prev_90d_mm"] = b_s.rolling(90, min_periods=90).sum()
        f["balance_prev_180d_mm"] = b_s.rolling(180, min_periods=180).sum()

        f["wind_sse_3d_mean"] = ws_s.rolling(3, min_periods=3).mean()
        f["wind_sse_7d_max"] = ws_s.rolling(7, min_periods=7).max()
        f["wind_max_3d"] = wmax_s.rolling(3, min_periods=3).max()

        # Anomalia causal (expansiva apenas no passado até d-1 -> zero vazamento!)
        exp_mean_7 = f["rain_prev_7d_mm"].expanding(min_periods=180).mean()
        exp_std_7 = f["rain_prev_7d_mm"].expanding(min_periods=180).std().replace(0, np.nan)
        f["rain_7d_zscore_causal"] = ((f["rain_prev_7d_mm"] - exp_mean_7) / exp_std_7).fillna(0.0).clip(-4, 8)

        exp_mean_b90 = f["balance_prev_90d_mm"].expanding(min_periods=180).mean()
        exp_std_b90 = f["balance_prev_90d_mm"].expanding(min_periods=180).std().replace(0, np.nan)
        f["bal_90d_zscore_causal"] = ((f["balance_prev_90d_mm"] - exp_mean_b90) / exp_std_b90).fillna(0.0).clip(-5, 5)

        # Junta forçante de bacia regional + montante Porto Alegre/Guaíba
        f = f.join(basin_daily[["basin_rain_7d", "basin_rain_15d", "basin_rain_30d", "basin_api_090"]], how="left")
        f = f.join(poa[["poa_rain_7d", "poa_rain_15d", "poa_rain_30d", "poa_rain_lag3_10d", "poa_api_092"]], how="left")

        # Interações físicas compostas (chuva/bacia × represamento eólico S/SE)
        f["compound_api_wind"] = f["api_085"] * f["wind_sse_3d_mean"] / 100.0
        f["compound_poa_wind"] = f["poa_rain_15d"] * f["wind_sse_3d_mean"] / 100.0
        f["compound_basin_wind"] = f["basin_rain_15d"] * f["wind_sse_3d_mean"] / 100.0

        # Sazonalidade cíclica
        doy = f.index.dayofyear.to_numpy(dtype=float)
        f["doy_sin"] = np.sin(2.0 * np.pi * doy / 365.25)
        f["doy_cos"] = np.cos(2.0 * np.pi * doy / 365.25)

        enriched[mid] = f

    return enriched, poa


def run_ml_benchmark(enriched_weather: dict[int, pd.DataFrame]) -> dict[str, Any]:
    events = pd.read_csv(ROOT / "data/processed/pelotas/ambiental/eventos_regiao_ambiente_impactos.csv")
    events["date"] = pd.to_datetime(events["date"])
    events["reported_date"] = pd.to_datetime(events["reported_date"])
    events["month"] = events["date"].dt.month.astype(str)
    events["cobrade"] = events["Cod_Cobrade"].astype(str)

    # Junta features ricas por (municipality_id, date)
    rich_rows = []
    for _, row in events.iterrows():
        mid = int(row["municipality_id"])
        dt = row["date"]
        if mid in enriched_weather and dt in enriched_weather[mid].index:
            rich_rows.append(enriched_weather[mid].loc[dt].to_dict())
        else:
            rich_rows.append({})
    rich_df = pd.DataFrame(rich_rows, index=events.index)
    # Substitui colunas sobrepostas pelas versões ricas
    for col in rich_df.columns:
        events[col] = rich_df[col]

    territory = ["population_2010", "area_km2_2010", "density_2010"]
    base_rain = ["rain_prev_1d_mm", "rain_prev_3d_mm", "rain_prev_7d_mm", "rain_prev_30d_mm"]
    rich_rain = [
        "rain_prev_1d_mm",
        "rain_prev_3d_mm",
        "rain_prev_7d_mm",
        "rain_prev_15d_mm",
        "rain_prev_30d_mm",
        "rain_max_1d_in_7d",
        "api_085",
        "api_093",
        "balance_prev_7d_mm",
        "balance_prev_30d_mm",
        "wind_sse_3d_mean",
        "wind_sse_7d_max",
        "wind_max_3d",
        "rain_7d_zscore_causal",
        "basin_rain_7d",
        "basin_rain_15d",
        "basin_rain_30d",
        "basin_api_090",
        "poa_rain_7d",
        "poa_rain_15d",
        "poa_rain_lag3_10d",
        "poa_api_092",
        "compound_api_wind",
        "compound_poa_wind",
        "compound_basin_wind",
        "doy_sin",
        "doy_cos",
    ]
    base_dry = ["rain_prev_30d_mm", "rain_prev_90d_mm", "rain_prev_180d_mm", "balance_prev_90d_mm"]
    rich_dry = [
        "rain_prev_30d_mm",
        "rain_prev_90d_mm",
        "rain_prev_180d_mm",
        "balance_prev_30d_mm",
        "balance_prev_90d_mm",
        "balance_prev_180d_mm",
        "bal_90d_zscore_causal",
        "api_093",
        "basin_rain_30d",
        "doy_sin",
        "doy_cos",
    ]

    results: list[dict[str, Any]] = []
    cqr_summary: list[dict[str, Any]] = []
    feature_importance_top: dict[str, list[dict[str, Any]]] = {}

    # Log-escala da taxa por 100k habitantes (evita valores 1e-6 que achata log1p!)
    SCALE = 100_000.0

    for group, b_env, r_env, targets in [
        ("chuva_inundacao", base_rain, rich_rain, ["DH_DESABRIGADOS", "DH_DESALOJADOS", "DH_OUTROS AFETADOS"]),
        ("seca", base_dry, rich_dry, ["DH_AFETADOS_SECA_ESTIAGEM"]),
    ]:
        frame = events[events["hazard_group"].eq(group) & events["date"].ge("2013-01-01")].copy()
        frame = frame.dropna(subset=territory + r_env + targets).sort_values("date")

        # Holdout temporal EXATO do experimento anterior (Pelotas fora do treino, embargo 1 mês)
        train = frame[(frame["date"] < "2022-12-01") & (frame["reported_date"] < "2022-12-01") & frame["municipality_id"].ne(PELOTAS)].copy()
        test = frame[frame["date"].ge("2023-01-01") & frame["date"].lt("2026-01-01")].copy()

        for target in targets:
            y_rate_tr = (train[target] / train["population_2010"]).to_numpy(dtype=float)
            y_log_tr = np.log1p(y_rate_tr * SCALE)
            pop_te = test["population_2010"].to_numpy(dtype=float)

            # 0. Baseline atual: taxa média por tipo
            rate_by_type = pd.Series(y_rate_tr, index=train.index).groupby(train["cobrade"]).mean()
            preds: dict[str, np.ndarray] = {}
            preds["0_baseline_taxa_media"] = (test["cobrade"].map(rate_by_type).fillna(float(np.mean(y_rate_tr))) * test["population_2010"]).to_numpy()

            # 1. Baseline atual: RF (4 features de chuva + mês one-hot + taxa linear)
            f_old = ["cobrade", "month"] + territory + b_env
            prep_old = ColumnTransformer([
                ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade", "month"]),
                ("num", "passthrough", territory + b_env),
            ])
            m_old = make_pipeline(prep_old, RandomForestRegressor(n_estimators=200, min_samples_leaf=5, max_depth=6, random_state=42, n_jobs=2))
            m_old.fit(train[f_old], y_rate_tr)
            preds["1_atual_rf_linear"] = np.maximum(0.0, m_old.predict(test[f_old])) * pop_te

            # Features ricas (substitui month one-hot por doy_sin/doy_cos + hidrometeorologia)
            f_rich = ["cobrade"] + territory + r_env
            prep_tree = ColumnTransformer([
                ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade"]),
                ("num", "passthrough", territory + r_env),
            ])
            prep_lin = ColumnTransformer([
                ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade"]),
                ("num", StandardScaler(), territory + r_env),
            ])

            X_tr_tree = prep_tree.fit_transform(train[f_rich])
            X_te_tree = prep_tree.transform(test[f_rich])
            X_tr_lin = prep_lin.fit_transform(train[f_rich])
            X_te_lin = prep_lin.transform(test[f_rich])

            # 2. RF com features ricas (escala linear -> isola ganho de pré-processamento)
            rf_rich = RandomForestRegressor(n_estimators=250, min_samples_leaf=4, max_depth=7, random_state=42, n_jobs=2)
            rf_rich.fit(X_tr_tree, y_rate_tr)
            preds["2_rf_rich_linear"] = np.maximum(0.0, rf_rich.predict(X_te_tree)) * pop_te

            # 3. RF com features ricas em log1p (isola ganho da transformação log1p)
            rf_log = RandomForestRegressor(n_estimators=250, min_samples_leaf=4, max_depth=7, random_state=42, n_jobs=2)
            rf_log.fit(X_tr_tree, y_log_tr)
            preds["3_rf_rich_log1p"] = np.maximum(0.0, np.expm1(rf_log.predict(X_te_tree)) / SCALE) * pop_te

            # 4. HistGradientBoostingRegressor em log1p (perda L1/MAE robusta a extremos!)
            hgb_log = HistGradientBoostingRegressor(
                loss="absolute_error", max_iter=180, max_depth=4, learning_rate=0.04,
                min_samples_leaf=6, l2_regularization=1.5, random_state=42
            )
            hgb_log.fit(X_tr_tree, y_log_tr)
            p_hgb_log = np.maximum(0.0, np.expm1(hgb_log.predict(X_te_tree)) / SCALE) * pop_te
            preds["4_hgb_l1_log1p"] = p_hgb_log

            # 5. ExtraTreesRegressor em log1p
            et_log = ExtraTreesRegressor(n_estimators=300, min_samples_leaf=3, max_depth=8, random_state=42, n_jobs=2)
            et_log.fit(X_tr_tree, y_log_tr)
            p_et_log = np.maximum(0.0, np.expm1(et_log.predict(X_te_tree)) / SCALE) * pop_te
            preds["5_extratrees_log1p"] = p_et_log

            # 6. Ridge regularizado em log1p (bom para extrapolação em extremos com n pequeno!)
            ridge_log = Ridge(alpha=25.0)
            ridge_log.fit(X_tr_lin, y_log_tr)
            p_ridge_log = np.maximum(0.0, np.expm1(np.clip(ridge_log.predict(X_te_lin), 0.0, 12.5)) / SCALE) * pop_te
            preds["6_ridge_log1p"] = p_ridge_log

            # 7. Modelo Hurdle (2 estágios: P(y>0) * E[y | y>0] em log1p)
            pos_mask = y_rate_tr > 0
            if pos_mask.sum() >= 10 and (~pos_mask).sum() >= 5:
                clf = HistGradientBoostingClassifier(max_iter=120, max_depth=3, learning_rate=0.05, min_samples_leaf=6, random_state=42)
                clf.fit(X_tr_tree, pos_mask.astype(int))
                prob_pos = clf.predict_proba(X_te_tree)[:, 1]
                reg_pos = HistGradientBoostingRegressor(
                    loss="absolute_error", max_iter=150, max_depth=3, learning_rate=0.04,
                    min_samples_leaf=5, l2_regularization=2.0, random_state=42
                )
                reg_pos.fit(X_tr_tree[pos_mask], y_log_tr[pos_mask])
                cond_val = np.maximum(0.0, np.expm1(reg_pos.predict(X_te_tree)) / SCALE)
                preds["7_hurdle_hgb_log1p"] = (prob_pos * cond_val) * pop_te
            else:
                preds["7_hurdle_hgb_log1p"] = p_hgb_log

            # 8. Ensemble Blend (log-space average: HGB + ExtraTrees + Ridge)
            blend_log = 0.45 * hgb_log.predict(X_te_tree) + 0.35 * et_log.predict(X_te_tree) + 0.20 * np.clip(ridge_log.predict(X_te_lin), 0.0, 12.5)
            preds["8_ensemble_log1p"] = np.maximum(0.0, np.expm1(blend_log) / SCALE) * pop_te

            # 9. Conformalized Quantile Regression (CQR: HistGradientBoosting q=0.10, 0.50, 0.90)
            # Split temporal interno no treino: 75% fit / 25% calibração conformal
            split_i = max(20, int(len(train) * 0.75))
            X_fit, y_fit = X_tr_tree[:split_i], y_log_tr[:split_i]
            X_cal, y_cal = X_tr_tree[split_i:], y_log_tr[split_i:]

            q_models = {}
            for q in (0.10, 0.50, 0.90):
                qm = HistGradientBoostingRegressor(
                    loss="quantile", quantile=q, max_iter=150, max_depth=3,
                    learning_rate=0.04, min_samples_leaf=6, l2_regularization=1.5, random_state=42
                )
                qm.fit(X_fit, y_fit)
                q_models[q] = qm

            cal_lo = q_models[0.10].predict(X_cal)
            cal_hi = q_models[0.90].predict(X_cal)
            # Escore de não-conformidade CQR (Romano et al., 2019)
            scores = np.maximum(cal_lo - y_cal, y_cal - cal_hi)
            alpha = 0.20  # alvo de cobertura 80%
            q_level = min(1.0, math.ceil((len(scores) + 1) * (1.0 - alpha)) / max(1, len(scores)))
            q_hat = float(np.quantile(scores, q_level)) if len(scores) else 0.0

            te_lo_raw = q_models[0.10].predict(X_te_tree)
            te_med = q_models[0.50].predict(X_te_tree)
            te_hi_raw = q_models[0.90].predict(X_te_tree)
            te_lo_cqr = np.maximum(0.0, te_lo_raw - q_hat)
            te_hi_cqr = np.minimum(12.5, te_hi_raw + q_hat)

            p_cqr_lo = (np.expm1(te_lo_cqr) / SCALE) * pop_te
            p_cqr_med = (np.expm1(np.maximum(0.0, te_med)) / SCALE) * pop_te
            p_cqr_hi = (np.expm1(te_hi_cqr) / SCALE) * pop_te
            preds["9_hgb_quantile_cqr_p50"] = p_cqr_med

            # Métricas CQR (cobertura antes vs. depois da calibração conformal)
            y_te_actual = test[target].to_numpy(dtype=float)
            p_raw_lo = (np.expm1(np.maximum(0.0, te_lo_raw)) / SCALE) * pop_te
            p_raw_hi = (np.expm1(np.minimum(12.5, te_hi_raw)) / SCALE) * pop_te
            cov_raw = float(np.mean((y_te_actual >= p_raw_lo - 1e-6) & (y_te_actual <= p_raw_hi + 1e-6)))
            cov_cqr = float(np.mean((y_te_actual >= p_cqr_lo - 1e-6) & (y_te_actual <= p_cqr_hi + 1e-6)))
            pel_mask = test["municipality_id"].eq(PELOTAS).to_numpy()
            cov_pel_cqr = float(np.mean((y_te_actual[pel_mask] >= p_cqr_lo[pel_mask] - 1e-6) & (y_te_actual[pel_mask] <= p_cqr_hi[pel_mask] + 1e-6))) if pel_mask.any() else None

            cqr_summary.append({
                "group": group,
                "target": target,
                "n_test": int(len(test)),
                "target_coverage": 0.80,
                "raw_quantile_coverage": round(cov_raw, 3),
                "cqr_conformal_coverage": round(cov_cqr, 3),
                "pelotas_cqr_coverage": round(cov_pel_cqr, 3) if cov_pel_cqr is not None else None,
                "pinball_p50_people": round(float(mean_pinball_loss(y_te_actual, p_cqr_med, alpha=0.50)), 1),
                "pinball_p90_people": round(float(mean_pinball_loss(y_te_actual, p_cqr_hi, alpha=0.90)), 1),
                "median_interval_width_people": round(float(np.median(p_cqr_hi - p_cqr_lo)), 1),
            })

            # Top features no ExtraTrees log1p (para transparência XAI)
            feat_names = list(prep_tree.get_feature_names_out())
            imps = et_log.feature_importances_
            top_idx = np.argsort(imps)[::-1][:8]
            feature_importance_top[f"{group}:{target}"] = [
                {"feature": feat_names[i].replace("num__", "").replace("cat__", ""), "importance": round(float(imps[i]), 4)}
                for i in top_idx
            ]

            # Walk-Forward TimeSeriesSplit (4 folds) dentro do treino para validar sem olhar o teste
            tscv = TimeSeriesSplit(n_splits=4)
            cv_scores = {}
            for mname, factory in [
                ("1_atual_rf_linear", lambda: ("old", RandomForestRegressor(n_estimators=120, min_samples_leaf=5, max_depth=6, random_state=42))),
                ("4_hgb_l1_log1p", lambda: ("log", HistGradientBoostingRegressor(loss="absolute_error", max_iter=150, max_depth=4, learning_rate=0.04, min_samples_leaf=6, l2_regularization=1.5, random_state=42))),
                ("5_extratrees_log1p", lambda: ("log", ExtraTreesRegressor(n_estimators=180, min_samples_leaf=3, max_depth=8, random_state=42))),
            ]:
                fold_maes = []
                for tr_i, va_i in tscv.split(train):
                    mode, mdl = factory()
                    va_pop = train["population_2010"].iloc[va_i].to_numpy(dtype=float)
                    va_true = train[target].iloc[va_i].to_numpy(dtype=float)
                    if mode == "old":
                        pp = ColumnTransformer([("c", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["cobrade", "month"]), ("n", "passthrough", territory + b_env)])
                        Xtr = pp.fit_transform(train[f_old].iloc[tr_i])
                        Xva = pp.transform(train[f_old].iloc[va_i])
                        mdl.fit(Xtr, y_rate_tr[tr_i])
                        va_pred = np.maximum(0.0, mdl.predict(Xva)) * va_pop
                    else:
                        mdl.fit(X_tr_tree[tr_i], y_log_tr[tr_i])
                        va_pred = np.maximum(0.0, np.expm1(mdl.predict(X_tr_tree[va_i])) / SCALE) * va_pop
                    fold_maes.append(mean_absolute_error(va_true, va_pred))
                cv_scores[mname] = round(float(np.mean(fold_maes)), 2)

            # Avalia todos os modelos em ambos os escopos
            for name, pred in preds.items():
                for scope, mask in {
                    "regiao_exceto_Pelotas": test["municipality_id"].ne(PELOTAS).to_numpy(),
                    "Pelotas": test["municipality_id"].eq(PELOTAS).to_numpy(),
                }.items():
                    if not mask.any():
                        continue
                    actual = test.loc[mask, target].to_numpy(dtype=float)
                    mae = float(mean_absolute_error(actual, pred[mask]))
                    bias = float(np.mean(pred[mask] - actual))
                    rmsle = float(np.sqrt(np.mean((np.log1p(np.maximum(0, pred[mask])) - np.log1p(np.maximum(0, actual))) ** 2)))
                    results.append({
                        "group": group,
                        "target": target,
                        "scope": scope,
                        "model": name,
                        "n": int(mask.sum()),
                        "mae_people": round(mae, 2),
                        "bias_people": round(bias, 2),
                        "rmsle": round(rmsle, 3),
                        "walkforward_cv_mae": cv_scores.get(name),
                    })

    return {
        "metrics": results,
        "cqr_conformal": cqr_summary,
        "top_features": feature_importance_top,
    }


def run_twi_dem_benchmark() -> dict[str, Any]:
    """
    Calcula TWI (Topographic Wetness Index = ln(a / tan(beta))) diretamente do DEM real
    de Pelotas e compara sua aderência espacial (Precision / Recall / F1 / IoU) contra
    os 11 polígonos oficiais de risco SGB 2025 versus os 6 círculos fixos atuais.
    """
    dem_raw = json.loads((ROOT / "data/raw/pelotas/pelotas_dem_grid.json").read_text())
    dem = np.array(dem_raw["elevation_m"], dtype=float)
    lats = np.array(dem_raw["lats"], dtype=float)
    lons = np.array(dem_raw["lons"], dtype=float)
    rows, cols = dem.shape

    # Polígono municipal + polígonos SGB 2025
    bgeo = json.loads((ROOT / "data/raw/pelotas/pelotas_limite.geojson").read_text())
    city_poly = prep(shape(bgeo["features"][0]["geometry"]))
    sgb_geo = json.loads((ROOT / "data/raw/pelotas/sgb_risco_2025.geojson").read_text())
    sgb_polys = [prep(shape(f["geometry"])) for f in sgb_geo["features"]]

    inside = np.zeros((rows, cols), dtype=bool)
    sgb_mask = np.zeros((rows, cols), dtype=bool)
    for r in range(rows):
        for c in range(cols):
            pt = Point(float(lons[c]), float(lats[r]))
            if city_poly.contains(pt):
                inside[r, c] = True
                if any(p.contains(pt) for p in sgb_polys):
                    sgb_mask[r, c] = True

    water_mask = dem <= 0.15
    land_mask = inside & (~water_mask)

    # 1. Método atual: 6 círculos fixos URBAN_PLUVIAL_POCKETS + cota baixa
    from prediction_engine.models.flood import URBAN_PLUVIAL_POCKETS

    lat_g = lats[:, None]
    lon_g = lons[None, :]
    pockets_score = np.zeros_like(dem)
    for plat, plon, rad, w in URBAN_PLUVIAL_POCKETS:
        dist = np.sqrt((lat_g - plat) ** 2 + (lon_g - plon) ** 2)
        pockets_score = np.maximum(pockets_score, np.clip(1.0 - dist / (rad * 1.3), 0.0, 1.0) * w)
    pred_circles = land_mask & (pockets_score >= 0.15)

    # 2. TWI real derivado do DEM (D8 flow accumulation simplificado + declividade suavizada)
    dem_smooth = gaussian_filter(dem, sigma=0.8)
    cell_y_m = abs(float(dem_raw["dlat"])) * 111_320.0
    cell_x_m = abs(float(dem_raw["dlon"])) * 111_320.0 * math.cos(math.radians(float(np.mean(lats))))
    gy, gx = np.gradient(dem_smooth, cell_y_m, cell_x_m)
    slope = np.hypot(gx, gy)
    slope_safe = np.maximum(slope, 0.0005)

    # Fluxo D8 descendente ordenado do ponto mais alto ao mais baixo
    order = np.argsort(dem_smooth.ravel())[::-1]
    acc = np.ones((rows, cols), dtype=float)
    nbr_offsets = [(-1, -1, 1.414), (-1, 0, 1.0), (-1, 1, 1.414), (0, -1, 1.0), (0, 1, 1.0), (1, -1, 1.414), (1, 0, 1.0), (1, 1, 1.414)]
    for idx in order:
        r, c = divmod(int(idx), cols)
        z = dem_smooth[r, c]
        best_drop = 0.0
        best_rc = None
        for dr, dc, dfac in nbr_offsets:
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols:
                drop = (z - dem_smooth[nr, nc]) / dfac
                if drop > best_drop:
                    best_drop = drop
                    best_rc = (nr, nc)
        if best_rc is not None:
            acc[best_rc] += acc[r, c]

    specific_area = acc * math.sqrt(cell_x_m * cell_y_m)
    twi = np.log(specific_area / slope_safe)
    # TWI combinado com planície baixa (relevo real <= 6m)
    twi_land = twi[land_mask]
    twi_p75 = float(np.percentile(twi_land, 75))
    pred_twi_pure = land_mask & (twi >= twi_p75)
    pred_twi_lowland = land_mask & (twi >= float(np.percentile(twi_land, 65))) & (dem <= 6.0)

    def eval_mask(pred: np.ndarray, truth: np.ndarray) -> dict[str, Any]:
        tp = int((pred & truth).sum())
        fp = int((pred & ~truth).sum())
        fn = int((~pred & truth).sum())
        prec = tp / max(1, tp + fp)
        rec = tp / max(1, tp + fn)
        f1 = 2 * prec * rec / max(1e-9, prec + rec)
        iou = tp / max(1, tp + fp + fn)
        return {"tp": tp, "pred_cells": int(pred.sum()), "truth_cells": int(truth.sum()),
                "precision": round(prec, 3), "recall": round(rec, 3), "f1": round(f1, 3), "iou": round(iou, 3)}

    return {
        "sgb_cells_in_dem": int((sgb_mask & land_mask).sum()),
        "pelotas_land_cells": int(land_mask.sum()),
        "atual_6_circulos_fixos": eval_mask(pred_circles, sgb_mask & land_mask),
        "novo_twi_puro_p75": eval_mask(pred_twi_pure, sgb_mask & land_mask),
        "novo_twi_mais_planicie_6m": eval_mask(pred_twi_lowland, sgb_mask & land_mask),
    }


def run_hidrosens_may2024_correlation(enriched_weather: dict[int, pd.DataFrame]) -> dict[str, Any]:
    """
    Testa se o índice composto (API bacia + POA/Guaíba lag + vento S/SE) explica melhor
    a subida real do nível nas réguas HidroSens em Maio/2024 do que a chuva local simples.
    """
    hs = pd.read_csv(ROOT / "data/processed/pelotas/ambiental/hidrosens_horario.csv")
    hs["ts"] = pd.to_datetime(hs["timestamp"], utc=True).dt.tz_convert("America/Sao_Paulo")
    hs["date"] = hs["ts"].dt.normalize().dt.tz_localize(None)
    pel_w = enriched_weather[PELOTAS]

    out = {}
    for ch, field, label in [(2541390, "field2", "Canal_Sao_Goncalo"), (2544062, "field1", "Laranjal")]:
        sub = hs[hs["channel"].eq(ch)].groupby("date")[field].median().dropna()
        joined = pd.DataFrame({"level_raw": sub}).join(pel_w, how="inner").dropna(subset=["rain_prev_7d_mm", "poa_api_092", "wind_sse_3d_mean"])
        if len(joined) < 8:
            continue
        # Índice composto simples (sem treino/overfit — só soma padronizada física!)
        z_local = (joined["api_085"] - joined["api_085"].mean()) / max(1e-6, joined["api_085"].std())
        z_poa = (joined["poa_api_092"] - joined["poa_api_092"].mean()) / max(1e-6, joined["poa_api_092"].std())
        z_wind = (joined["wind_sse_3d_mean"] - joined["wind_sse_3d_mean"].mean()) / max(1e-6, joined["wind_sse_3d_mean"].std())
        joined["idx_composto_bacia_vento"] = 0.25 * z_local + 0.55 * z_poa + 0.20 * z_wind

        corrs = {}
        for col in ["rain_prev_1d_mm", "rain_prev_7d_mm", "api_085", "basin_api_090", "poa_rain_lag3_10d", "poa_api_092", "wind_sse_3d_mean", "idx_composto_bacia_vento"]:
            c_p = float(joined["level_raw"].corr(joined[col], method="pearson"))
            c_s = float(joined["level_raw"].corr(joined[col], method="spearman"))
            corrs[col] = {"pearson": round(c_p, 3), "spearman": round(c_s, 3)}
        out[label] = {"days_overlap": int(len(joined)), "correlations": corrs}
    return out


def main() -> None:
    print("1/3 Construindo painel hidrometeorológico rico (24 municípios + POA/Guaíba)...")
    enriched, _ = build_rich_weather_panel()

    print("2/3 Rodando benchmark ML (Baseline vs Pré-processamento vs HGB/Hurdle/ExtraTrees/Ridge/Ensemble/CQR)...")
    ml_res = run_ml_benchmark(enriched)

    print("3/3 Rodando benchmark geomorfológico TWI no DEM + correlação HidroSens Maio/2024...")
    twi_res = run_twi_dem_benchmark()
    hs_res = run_hidrosens_may2024_correlation(enriched)

    report = {"ml_benchmark": ml_res, "twi_dem_benchmark": twi_res, "hidrosens_may2024": hs_res}
    REPORT_OUT.parent.mkdir(parents=True, exist_ok=True)
    REPORT_OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    # Imprime resumo tabular legível no terminal
    mdf = pd.DataFrame(ml_res["metrics"])
    for target in ["DH_DESABRIGADOS", "DH_DESALOJADOS", "DH_OUTROS AFETADOS", "DH_AFETADOS_SECA_ESTIAGEM"]:
        print(f"\n==================== {target} ====================")
        for scope in ["regiao_exceto_Pelotas", "Pelotas"]:
            sub = mdf[(mdf["target"] == target) & (mdf["scope"] == scope)].sort_values("mae_people")
            print(f"--- Escopo: {scope} (n={sub['n'].iloc[0]}) ---")
            print(sub[["model", "mae_people", "bias_people", "rmsle", "walkforward_cv_mae"]].to_string(index=False))

    print("\n==================== CONFORMAL QUANTILE REGRESSION (CQR) ====================")
    print(pd.DataFrame(ml_res["cqr_conformal"]).to_string(index=False))

    print("\n==================== TWI NO DEM vs 6 CÍRCULOS FIXOS (contra SGB 2025) ====================")
    print(json.dumps(twi_res, indent=2, ensure_ascii=False))

    print("\n==================== CORRELAÇÃO HIDROSENS MAIO/2024 ====================")
    print(json.dumps(hs_res, indent=2, ensure_ascii=False))
    print(f"\nRelatório salvo em {REPORT_OUT}")


if __name__ == "__main__":
    main()
