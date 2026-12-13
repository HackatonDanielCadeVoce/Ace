# Minuano · Documentação Técnica Completa do Sistema Preditivo (Pelotas / RS)

> [Índice dos estudos](README.md) · [Guia de execução atual](../execucao.md). Registro experimental de Pelotas. Execute os comandos a partir da raiz do repositório.

Este documento consolida **todas as bases de dados, estruturas de arquivos, etapas de pré-processamento, modelos de terreno (MDT/TWI), simulação de incerteza, algoritmos de Machine Learning, grafo viário, previsão meteorológica ao vivo, métricas de benchmark e limites científicos** do motor preditivo do **Minuano — Sistema Integrado de Resiliência Climática** aplicado ao município de **Pelotas (RS — código IBGE `4314407`)**.

> O motor local roda sem chave comercial. Serviços e bases externas têm [termos próprios](../referencias.md).

---

## 1. Arquitetura Geral do Motor Preditivo

Em uma execução local de referência, o fluxo de predição levou **`~183 ms`** por chamada (`POST /api/engine/simulate`) e integra dados estáticos em cache, previsão meteorológica real de 72h, física de terreno, ensemble estocástico, Machine Learning supervisionado com calibração conformal e teoria dos grafos:

```mermaid
flowchart TD
    A["Open-Meteo Forecast 72h (Ao Vivo)\nPelotas + Montante Guaíba/POA"] --> B["Pré-processamento Hidrometeorológico\nAPI_085 · Bacia 15–30d · POA lag 3–10d · Vento S/SE 165°"]
    C["ERA5 Reanálise 1990–2025\n13.149 dias (Pelotas + 24 municípios + POA)"] --> B
    C --> D["Monte Carlo com Bootstrap Empírico\n60 cenários pareados (1.602 dias chuvosos)"]
    E["MDT Real AWS Terrarium 60×80\n+ Polígono IBGE + SGB 2025 + OSM"] --> F["Modelo Físico Híbrido\nbinary_propagation + Wind Setup + TWI Urbano/EDT"]
    B --> G["IA de Impactos Humanos (2013–2022)\nHurdle+Gamma GLM (Desabrigados)\nExtraTrees sqrt (Desalojados) + Hurdle-CQR + XAI"]
    D --> H["Vulnerabilidade Social V_i\ne Prioridade Operacional P_i (11 Setores)"]
    F --> H
    H --> I["Grafo Viário Arterial 10× (OSM)\n213 nós · 292 arestas · Dijkstra · Isolamento"]
    I --> J["Logística IA\nTF-IDF NLP · MILP HiGHS · VRP 2-opt"]
    G --> K["Contrato Canônico Experimental\nDashboard Web + Mobile PWA + Alertas (Revisão Humana)"]
    H --> K
    J --> K
```

---

## 2. Catálogo Completo das Bases de Dados Utilizadas

### 2.1. Resumo Consolidado

| # | Base de Dados | Origem / Fonte Oficial | Formato / Caminho no Repositório | Volume / Cobertura | Uso no Motor Preditivo |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | **ERA5 Reanálise Diária — Pelotas** | Open-Meteo Archive API (ECMWF ERA5) | `data/processed/pelotas/ambiental/era5_pelotas_diario.csv` | `13.149` dias (`1990-01-01` a `2025-12-31`), `1.602` dias chuvosos (`>=10 mm`) | Bootstrap empírico do Monte Carlo, curva de persistência `24h/48h/72h`, estatísticas climatológicas e fallback offline |
| **2** | **ERA5 Reanálise Diária — Região IBGE 4302 (23 municípios + Pelotas)** | Open-Meteo Archive API (ECMWF ERA5) | `data/raw/pelotas/ambiental/era5_regiao/*.json` (`23` arquivos) | `5.114` dias por município (`2012-01-01` a `2025-12-31`) | Chuva espacial média da bacia (`15d/30d`), API da bacia e features de treino do ML supervisionado |
| **3** | **ERA5 Reanálise Diária — Montante Guaíba / Porto Alegre** | Open-Meteo Archive API (ECMWF ERA5) | `data/raw/pelotas/ambiental/era5_porto_alegre_daily.json` | `13.149` dias (`1990-01-01` a `2025-12-31`) | Forçante a montante com defasagem hidráulica (`poa_rain_lag3_10d`) |
| **4** | **MDT / Altimetria Real de Pelotas** | AWS Open Data Terrain Tiles (Terrarium PNG, zoom 11) via `scripts/fetch_pelotas_dem.py` | `data/raw/pelotas/pelotas_dem_grid.json` (`22,9 KB`) | Grade `60×80` (`4.800` células; `-2,0 m` a `95,0 m`, mediana `5,0 m`) | Propagação conectada de inundação (`binary_propagation`), TWI urbano, distância hídrica (`EDT`) e cota mínima de vias |
| **5** | **Limite Municipal Oficial de Pelotas** | IBGE Malhas Territoriais (GeoJSON) | `data/raw/pelotas/pelotas_limite.geojson` | Polígono oficial `EPSG:4326` | Recorte espacial da mancha inundada e auditoria de área |
| **6** | **Setores de Risco Geológico/Hidrológico SGB 2025** | Serviço Geológico do Brasil (SGB / CPRM) | `data/raw/pelotas/sgb_risco_2025.geojson` e `data/processed/pelotas/setores_risco_sgb_2025.csv` | `11` setores (`5` Muito Alto, `6` Alto), `11.687` domicílios / `46.748` pessoas estimadas (`4×`) | Exposição por setor, vulnerabilidade $V_i$, bolsões pluviais, corte de vias e validação espacial do TWI |
| **7** | **Atlas Digital de Desastres no Brasil (S2iD)** | Ministério da Integração e do Desenvolvimento Regional (MDR / S2iD) | `data/processed/pelotas/eventos_pelotas.csv`, `dataset_impactos_rs.csv`, `eventos_regiao_ambiente_impactos.csv` | `18` eventos em Pelotas (`1995–2025`), `302` na Região 4302, `1.663` no RS | Alvos de treino e holdout temporal do ML (`DH_DESABRIGADOS`, `DH_DESALOJADOS`, `DH_OUTROS AFETADOS`, `Seca`) |
| **8** | **Censo Demográfico IBGE (2010 / 2022)** | IBGE / SIDRA API | `data/processed/pelotas/territorios_rs.csv` | Todos os municípios do RS (`population_2010`, `area_km2_2010`, `density_2010`) | Normalização em taxa por 100 mil hab. e features territoriais em `log1p` |
| **9** | **Malha Viária Arterial/Coletora Simplificada** | OpenStreetMap (Overpass API gratuita, ODbL) via `scripts/fetch_pelotas_roads.py` | `data/raw/pelotas/pelotas_road_graph.json` (`127,3 KB`) | `213` nós e `292` arestas conectadas (simplificadas de `13.365` elementos OSM) | Grafo viário (`NetworkX`), máscara urbana do TWI, isolamento de comunidades e rotas curvas IA |
| **10** | **Réguas Hidrométricas HidroSens (Mai/2024)** | ThingSpeak / HidroSens (canais `2541390` São Gonçalo e `2544062` Laranjal) | `data/processed/pelotas/ambiental/hidrosens_horario.csv` | `1.027` médias horárias (`2024-05-08` a `2024-05-31`) | Validação física do Índice Lagunar (`API + Bacia + Vento S/SE`). **Bloqueada do ML** por ausência de datum vertical calibrado e série longa |
| **11** | **Conferência Mensal Embrapa Clima Temperado** | Boletins Embrapa Clima Temperado (Pelotas) | `data/processed/pelotas/ambiental/embrapa_conferencia_mensal.csv` | Conferência mensal (Jan/2023 e Mai/2024) | Checagem cruzada de qualidade da chuva ERA5 |
| **12** | **Previsão Meteorológica Real 72h (Ao Vivo)** | Open-Meteo Forecast API (`past_days=30`, `forecast_days=3`) | Em memória (cache de `15 min`) via `GET /api/forecast/live` | Pelotas + Porto Alegre/Guaíba em tempo real | Alimentação automática de cenários reais no dashboard e no modelo de IA |
| **13** | **Abrigos Oficiais Mai/2024 & Base Operacional Municipal** | Levantamento municipal Mai/2024 + SQLite local | `dashboard/data/pelotas_dashboard.json` e `data/nexo_municipal.db` (auto-gerado) | `8` abrigos reais + alertas, relatos cidadãos (`via_bloqueada`), missões, lotes e danos | Feedback operacional em tempo real sobre bloqueios de vias e despacho logístico |

---

### 2.2. Estrutura Detalhada (Schemas) das Principais Bases

#### A) Série Diária ERA5 — `era5_pelotas_diario.csv`
- **Granularidade:** 1 linha por dia (`1990-01-01` a `2025-12-31`, `13.149` linhas).
- **Colunas:**
  - `date` (`YYYY-MM-DD`)
  - `precipitation_sum` (`mm/dia`)
  - `et0_fao_evapotranspiration` (`mm/dia` — evapotranspiração de referência FAO-56)
  - `wind_speed_10m_max` (`km/h` — velocidade máxima diária a 10 m)
  - `wind_direction_10m_dominant` (`graus 0°–360°`, onde `165°` = S/SE)

#### B) Grade Altimétrica Real (MDT) — `pelotas_dem_grid.json`
- **Decodificação Terrarium PNG:** `elevação (m) = (R × 256 + G + B / 256) − 32768`.
- **Chaves JSON:** `source`, `fetched_at`, `crs` (`EPSG:4326`), `zoom` (`11`), `rows` (`60`), `cols` (`80`), `lat_min`, `lat_max`, `lon_min`, `lon_max`, `dlat`, `dlon`, `lats[60]`, `lons[80]`, `elevation_m[60][80]`, `stats`.
- **Estatísticas reais de Pelotas:** `min = -2,0 m`, `p10 = 0,0 m`, `p25 = 1,0 m`, `mediana = 5,0 m`, `p75 = 15,0 m`, `max = 95,0 m`, `1.156` células hídricas (`<= 0,5 m`) e `990` células de planície baixa (`<= 3,0 m`).

#### C) Setores de Risco SGB 2025 — `setores_risco_sgb_2025.csv` + `sgb_risco_2025.geojson`
- **Colunas:** `num_setor` (`RS_PELOTAS_SR_001_SGB` .. `SR_011_SGB`), `local`, `data_setor`, `grau_risco` (`Alto` / `Muito alto`), `num_domi`, `num_pess` (sempre exatamente `4 × num_domi`), `tipolo_g1`, `area_km2`, `fraction_inside_municipality`.
- **Caveat obrigatório:** `46.748` pessoas é uma **estimativa de população residente em áreas mapeadas de risco** (fator fixo `4×`), e **não** a contagem de afetados observados em 2024.

#### D) Dataset de Eventos e Impactos — `eventos_regiao_ambiente_impactos.csv`
- **Granularidade:** 1 linha por protocolo S2iD único (`302` linhas na Região Intermediária IBGE 4302; `96` colunas).
- **Chaves principais:** `Protocolo_S2iD`, `Cod_IBGE_Mun`, `Cod_Cobrade`, `date` (`Data_Evento`), `reported_date` (`Data_Registro`), `hazard_group` (`chuva_inundacao` / `seca`), `all_human_fields_zero`, alvos humanos separados (`DH_DESABRIGADOS`, `DH_DESALOJADOS`, `DH_OUTROS AFETADOS`, `DH_AFETADOS_SECA_ESTIAGEM`), variáveis territoriais (`population_2010`, `area_km2_2010`, `density_2010`) e acumulados meteorológicos até `d-1`.

#### E) Malha Viária Simplificada — `pelotas_road_graph.json`
- **Nós (`213`):** `188` entroncamentos arteriais/coletoras (`junction`), `11` setores SGB (`sector`), `8` abrigos oficiais (`shelter`), `2` hospitais/UPA (`hospital`), `1` hub Defesa Civil (`hub`), `1` corredor Três Vendas (`corridor`), `1` ponte Arroio Pelotas (`bridge`), `1` comunidade rural (`community`).
- **Arestas (`292`):** cada objeto contém `id`, `u`, `v`, `name`, `highway`, `length_km`, `min_elev_m`, `mean_elev_m`, `affected_by_sectors[]`, `critical_threshold`, `coords[[lat, lon], ...]` (polilinha curva subamostrada até 8 vértices).

---

## 3. Pré-processamento e Engenharia de Features Hidrometeorológicas

Todo o pré-processamento é **estritamente causal** (todas as janelas móveis terminam em **`d-1`** — nunca usam informação do dia do evento ou do futuro, eliminando vazamento temporal).

### 3.1. Conjunto Compacto Fisicamente Ortogonal (10 Sinais + Território)
Definido em `prediction_engine/models/impact_ml.py` e validado por ablação contra conjuntos colineares maiores (`31` features):

1. **Índice de Precipitação Antecedente com Decaimento Exponencial (`api_085`):**
   $$\text{API}_t = \sum_{k=1}^{t} P_{t-k} \cdot (0{,}85)^{k-1}$$
   Aproxima a **saturação do solo** (chuva recente pesa exponencialmente mais do que chuva antiga).
2. **Pico Diário Recente (`rain_max_1d_in_7d`):** maior chuva diária nos 7 dias anteriores (captura eventos convectivos/alagamento relâmpago).
3. **Acumulado Local 30 Dias (`rain_prev_30d_mm`):** memória hídrica mensal local.
4. **Forçante Espacial da Bacia — Região 4302 (`basin_rain_15d`, `basin_rain_30d`):** média espacial diária de precipitação sobre os **24 municípios** da Região Intermediária IBGE 4302 acumulada em 15 e 30 dias.
5. **Forçante Hidráulica a Montante — Guaíba / Porto Alegre (`poa_rain_lag3_10d`):** acumulado de chuva em Porto Alegre entre **`d-10` e `d-3`** (defasagem física de 3 a 10 dias correspondente ao tempo de deslocamento da onda de cheia pelo sistema Guaíba → Lagoa dos Patos).
6. **Projeção Vetorial do Vento de Represamento S/SE (`wind_sse_3d_mean`):**
   $$W_{\text{SSE},t} = \max\Big(0,\; v_t \cdot \cos\big(\theta_t - 165^\circ\big)\Big)$$
   Média móvel de 3 dias do componente do vento que empurra/represa a Lagoa dos Patos contra o Laranjal e o Canal São Gonçalo.
7. **Interação Física Composta (`compound_basin_wind`):**
   $$\text{compound\_basin\_wind} = \frac{\text{basin\_rain\_15d} \times \text{wind\_sse\_3d\_mean}}{100}$$
   Representa o cenário crítico de Pelotas: bacia cheia simultaneamente a vento S/SE represando a foz.
8. **Sazonalidade Cíclica (`doy_sin`, `doy_cos`):**
   $$\sin\!\left(\frac{2\pi \cdot \text{dia\_do\_ano}}{365{,}25}\right), \quad \cos\!\left(\frac{2\pi \cdot \text{dia\_do\_ano}}{365{,}25}\right)$$
   Substitui `OneHotEncoder(month)` para evitar fragmentação em 12 partições isoladas com amostras pequenas.
9. **Escalonamento Territorial em `log1p`:** `log_pop_2010`, `log_area_2010`, `log_density_2010` + `OneHotEncoder(cobrade)` + `RobustScaler` para modelos lineares/GLM (impede alavancagem excessiva de municípios grandes frente a municípios pequenos).
10. **Transformação do Alvo:** os impactos são modelados como **taxa por 100.000 habitantes** (`y_100k = (y / pop_2010) × 100.000`) com transformações específicas por distribuição (`sqrt` para desalojados; `log1p` / `Gamma` para desabrigados).

### 3.2. Índice Físico Lagunar Padronizado (Validado contra HidroSens Mai/2024)
$$Z_{\text{lagunar}} = 0{,}45 \cdot z(\text{API}_{0,85}) + 0{,}30 \cdot z(\text{API}_{\text{bacia},0,90}) + 0{,}25 \cdot z(W_{\text{SSE},3d})$$
Padronizado com médias e desvios-padrão climatológicos de 36 anos do ERA5 (sem treino supervisionado sobre os sensores). Classificado em faixas `baixo` (`<0,4`), `moderado` (`0,4–1,2`), `alto` (`1,2–2,2`) e `critico` (`>=2,2`).

---

## 4. Modelos de Terreno e Física Simplificada

Implementados em `prediction_engine/models/flood.py`:

### 4.1. Inundação Conectada no MDT Real (`ConnectedFloodModel`)
- **Algoritmo canônico:** `scipy.ndimage.binary_propagation(seeds, mask=susceptible)` sobre a grade real `60×80` (`pelotas_dem_grid.json`).
- **Regra hidráulica:** somente células válidas com `elev <= effective_level_m` **e conectadas hidraulicamente** à máscara de água permanente (`elev <= 0,15 m` — Lagoa dos Patos, Canal São Gonçalo e foz do Arroio Pelotas) inundam. Depressões secas isoladas são bloqueadas (verificado em teste unitário).
- **Inclinação de empilhamento eólico (*Wind Setup*):** o vento S/SE gera um gradiente positivo crescente na direção leste (`lon_norm`), elevando a lâmina relativa junto à margem da Lagoa dos Patos.
- **Inércia temporal:** o nível efetivo evolui no horizonte `h` por curva de potência $(h / 54)^{0,72}$, enquanto a chuva urbana responde por curva senoidal rápida com pico em `36h`.

### 4.2. Alagamento Pluvial Urbano Híbrido: **TWI Urbano + EDT + SGB**
Pré-computado uma única vez na inicialização do servidor sobre o MDT real:
1. **TWI (*Topographic Wetness Index*):**
   $$\text{TWI} = \ln\!\left(\frac{a}{\tan\beta}\right)$$
   Calculado via suavização gaussiana (`sigma=0.8`), gradiente topográfico (`tan β`, piso `0,0005`) e **acúmulo de fluxo D8 descendente** ordenado da maior para a menor elevação.
2. **Distância Euclidiana Hídrica (`EDT`):** `scipy.ndimage.distance_transform_edt(~water_mask)` em quilômetros.
3. **Máscara Urbana Objetiva (OSM):** filtra apenas células dentro de `~1,1 km` dos `188` entroncamentos viários arteriais do OpenStreetMap (evitando falsos positivos em várzeas rurais desabitadas).
4. **Índice Geomorfológico Urbano:**
   $$G_{\text{urb}} = 0{,}45 \cdot \text{baixo\_relevo}(\le 8\text{m}) + 0{,}35 \cdot \text{TWI}_{\text{norm}} + 0{,}20 \cdot \text{prox\_água}(\le 4{,}5\text{ km})$$
   Combinado com os `6` bolsões crônicos de microdrenagem urbana do SGB 2025 e amplificado por fator de remanso (`1,22×`) em eventos compostos quando o canal está elevado.

### 4.3. Balanço Pluvial Volumétrico (`UrbanPluvialModel`) e Estiagem (`DroughtIndicatorModel`)
- **Escoamento pluvial:** $V_{\text{excesso}} = \max(0,\; C \cdot P \cdot A - V_{\text{drenagem}} \cdot f_{\text{remanso}})$, com $C = 0{,}68$ e penalidade de remanso proporcional ao nível da lagoa.
- **Indicador de estiagem:** classificação do balanço climático acumulado de 90 dias (`chuva − ET0`, ERA5) em 4 níveis (`low`, `medium <= -50 mm`, `high <= -130 mm`, `critical <= -220 mm`).

---

## 5. Simulação de Incerteza Temporal (`T+0h → T+72h`)

Implementada em `prediction_engine/simulation/scenarios.py`:

- **Algoritmo:** **Ensemble Monte Carlo com Bootstrap Empírico Pareado** (`n = 60` cenários por horizonte `0h, 6h, 12h, 24h, 36h, 48h, 72h`).
- **Base empírica (chuva e vento):** sorteia pares reais `(anomalia_chuva, anomalia_vento)` dos **`1.602` dias chuvosos (`>=10 mm`)** da série ERA5 de Pelotas (`1990–2025`), preservando a assimetria direita da precipitação e a correlação real chuva × vento.
- **Crescimento da incerteza no horizonte:** interpolado sobre o **desvio-padrão empírico de persistência** observado no ERA5 em `24h`, `48h` e `72h`.
- **Componentes paramétricos (explicitamente sinalizados como não calibrados):** choque hidrológico do nível lagunar (acoplado a vento + chuva + ruído normal) e ruído de relevo (`σ = 0,055`).
- **Saídas:** bandas **p10 / p50 / p90** de população exposta e lâmina por setor, mais frequência de inundação de cenário $F_i \in [0, 1]$.

---

## 6. Modelos de Machine Learning Supervisionado, CQR e XAI

Implementados em `prediction_engine/models/impact_ml.py` (validados em `scripts/benchmark_predicao_ia.py` e `scripts/benchmark_predicao_r2.py`):

### 6.1. Partição temporal e territorial
- **Treino:** `2013-01-01` a `2022-11-30` (exigindo também `Data_Registro < 2022-12-01`) sobre os outros **21 municípios** da Região Intermediária IBGE 4302 (**Pelotas 100% excluída do treino**).
- **Embargo temporal:** `1` mês (`dez/2022`).
- **Teste (Holdout):** `2023-01-01` a `2025-12-31` (`80` eventos na região + `4` eventos em Pelotas, incluindo Maio/2024).
- **Validação interna:** *Walk-Forward* `TimeSeriesSplit` (4 folds temporais dentro do treino).

### 6.2. Modelos experimentais selecionados (Alvos Sempre Separados)

1. **`DH_DESABRIGADOS` (Pessoas que precisam de abrigo público):**
   - **Modelo pontual — Hurdle em 2 Estágios:**
     - *Estágio 1 (Probabilidade de ocorrência $P(y>0)$):* ensemble suave `0,5 × LogisticRegression(C=0.4) + 0,5 × ExtraTreesClassifier(n=220, max_depth=6)`.
     - *Estágio 2 (Magnitude condicional nos positivos $y>0$):* **`TweedieRegressor(power=2.0, alpha=5.0)` (Gamma GLM)** — escolhido por conseguir extrapolar suavemente fora da faixa histórica (melhor RMSLE em Pelotas).
   - **Incerteza — Hurdle-CQR (2 estágios):** `HistGradientBoostingRegressor(loss="quantile", q=0.10, 0.50, 0.90)` treinado nos positivos com calibração *Split Conformal* (Romano et al., 2019) sobre a fatia temporal final do treino (`meta = 80%`).
2. **`DH_DESALOJADOS` (Pessoas fora de casa, em casas de parentes/amigos):**
   - **Modelo pontual:** **`ExtraTreesRegressor(n=260, min_samples_leaf=3, max_depth=7, max_features=0.7)`** prevendo $\sqrt{y_{100k}}$ (transformação raiz quadrada — evita tanto a explosão linear quanto o achatamento excessivo do `log1p`).
   - **Incerteza:** **Hurdle-CQR** (`p10 / p50 / p90`).
3. **Explicabilidade (XAI) por Cenário:**
   - Perturbação por grupo físico (substituindo 1 bloco de cada vez pelo baseline calmo de Pelotas) + ponderação pelo sinal padronizado: atribui o percentual de contribuição a *(1) Chuva local & Saturação API*, *(2) Chuva na Bacia 4302*, *(3) Montante Guaíba/POA* e *(4) Vento S/SE 165°*.

---

## 7. Vulnerabilidade Social, Grafo Viário 10× e Logística IA

### 7.1. Vulnerabilidade Social ($V_i$) e Prioridade Operacional ($P_i$)
Em `prediction_engine/impact/vulnerability.py` (**a vulnerabilidade nunca altera a física da ameaça**):
$$V_i = 0{,}30 \cdot \text{SGB} + 0{,}25 \cdot \text{déficit\_drenagem} + 0{,}25 \cdot \text{recorrência} + 0{,}20 \cdot \text{escala\_pop}$$
$$P_i = \min\!\left(1;\; 0{,}48 \cdot F_i + 0{,}27 \cdot V_i + 0{,}25 \cdot \sqrt{\frac{\text{expostos}_i}{8000}} + 0{,}18 \cdot \mathbb{1}_{\text{isolado}}\right)$$

### 7.2. Grafo Viário 10× e Algoritmos de Rota
Em `prediction_engine/impact/mobility_graph.py` e `prediction_engine/impact/logistics_ai.py`:
- **Grafo:** `213` nós e `292` arestas reais do OSM (`~0,81 ms` por avaliação). Arestas inundadas ou com relato cidadão de `via_bloqueada` são removidas; arestas degradadas sofrem penalidade `2,4×`.
- **Conectividade e gargalos:** **Dijkstra de origem única** (`nx.single_source_dijkstra_path_length`) + **Pontos de Articulação (DFS / Tarjan)** (`nx.articulation_points`).
- **Triagem NLP de Relatos:** `scikit-learn` **TF-IDF + Similaridade Cosseno (`>= 0,55`) + proximidade Haversine (`<= 1,5 km`)** para deduplicação e extração automática de insumos.
- **Alocação de Frota × Carga:** **MILP Exato (`scipy.optimize.milp` — solver HiGHS)** com restrições binárias de entrega única, peso (`kg`), estoque real e compatibilidade modal (bloqueia veículos terrestres para ilhados, reservando embarcações).
- **Roteirização Multi-parada (VRP):** **Vizinho Mais Próximo ponderado por prioridade + Refinamento local 2-opt**, reconstruindo o traçado terrestre nó a nó pelas **polilinhas curvas reais do OSM via Dijkstra** (e distância Haversine pela orla/canal para embarcações).

---

## 8. Previsão Meteorológica Real 72h (Ao Vivo)

Implementada em `prediction_engine/models/live_forecast.py` (`GET /api/forecast/live`):
- Consulta simultaneamente **Open-Meteo Forecast API** para **Pelotas** (`past_days=30, forecast_days=3`) e **Porto Alegre/Guaíba** (`past_days=15, forecast_days=3`).
- Calcula automaticamente `rain_24h_peak`, `rain_72h_total`, `wind_sse_peak`, `api_085`, `poa_rain_lag3_10d` e estima `water_level_rel_m` combinando `API + montante Guaíba + vento S/SE`.
- Mantém **cache de 15 minutos** e **fallback offline automático** sobre os últimos 30 dias reais do ERA5 local.

---

## 9. Resultados Verificados de Benchmark (Antes vs. Depois)

Extraídos diretamente de `reports/pelotas/benchmark_ia.json` e `reports/pelotas/benchmark_ia_r2.json` (holdout `2023–2025`, Pelotas fora do treino):

| Dimensão / Métrica | Baseline Anterior | Modelo avaliado | Ganho Verificado |
| :--- | :---: | :---: | :---: |
| **Desalojados — Pelotas MAE (`n=4`)** | `563,2` (`RF linear`) | **`152,6`** (`ExtraTrees compacto sqrt`) | **`-72,9%` de erro** |
| **Desalojados — Pelotas Viés** | `+563,2` | **`-22,0`** | **`-96,1%` de viés** |
| **Desalojados — Walk-Forward CV MAE** | `66,9` | **`29,9`** (`ExtraTrees log1p`) | **`-55,2%`** |
| **Desabrigados — Região 4302 MAE / RMSLE** | `15,04` / `1,720` | **`13,40` / `1,402`** | **`-10,9%` MAE / `-18,5%` RMSLE** |
| **Desabrigados — Pelotas MAE / RMSLE** | `190,1` / `1,926` | **`178,7` / `1,592`** (`Hurdle + Gamma GLM`) | **Melhor RMSLE (`-17,3%`)** |
| **Calibração Conformal Hurdle-CQR (meta `80%`)** | Não existia | **`78,6%`** (Desal.) · **`76,2%`** (Desab.) | **Faixas calibradas reais** |
| **TWI Urbano + EDT + SGB vs. Polígonos SGB 2025** | `F1 0,131` / `IoU 0,070` | **`F1 0,210` / `IoU 0,117`** *(Zero manual: `0,183`)* | **`+60%` F1 / `+67%` IoU** |
| **Correlação Índice Físico vs. HidroSens Mai/24 (Laranjal)** | `r = 0,715` (`chuva 7d`) | **`r = 0,796` / `ρ = 0,807`** | Correlação de postos em maio de 2024 |
| **Correlação Índice Físico vs. HidroSens Mai/24 (S. Gonçalo)** | `r = 0,320` (`chuva 7d`) | **`ρ = 0,688`** | Coeficientes distintos, sem comparação percentual |
| **Grafo Viário — Escala e Latência** | `17` nós / `18` arestas (`0,25 ms`) | **`213` nós / `292` arestas (`0,81 ms`)** | **>12× detalhe em `< 1 ms`** |
| **Latência Simulação Completa (`POST /api/engine/simulate`)** | `~18 ms` (sem ML/TWI/10×) | **`~183 ms`** *(MDT+TWI+MC+Grafo 213n+ML+CQR+XAI)* | Medição local, dependente do ambiente |

---

## 10. Limites Científicos e Regras de Governança (Transparência Obrigatória)

1. **Status experimental explícito:** todas as saídas simuladas mantêm `validation_status = "experimental"` e `calibrated_probability = null`.
2. **Separação de métricas humanas:** `desabrigados`, `desalojados`, `outros afetados` e `afetados por seca` **nunca** são somados como um único indicador.
3. **Eventos extremos fora da faixa histórica:** árvores de decisão não extrapolam acima do máximo observado em `2013–2022` (motivo pelo qual Maio/2024 exige análise conjunta do `Hurdle + Gamma GLM` com o modelo físico no MDT).
4. **Pendências para certificação hidrodinâmica operacional:**
   - Integração de MDT de alta resolução (**ANADEM / LiDAR**);
   - Cadastro hidráulico de diques, casas de bombas e macrodrenagem do **SANEP**;
   - Série longa e **datum vertical certificado** das réguas **HidroSens / ANA / Marinha**;
   - Manchas reais georreferenciadas de cheias passadas para calibração pixel a pixel.
5. **Segurança operacional:** alertas exigem **aprovação humana explícita** da Defesa Civil e rotas simuladas em grafo **não substituem verificação em campo**.
