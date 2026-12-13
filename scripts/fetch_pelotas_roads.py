"""
Baixa e simplifica a malha viária arterial/coletora real de Pelotas (RS) a partir
do OpenStreetMap (Overpass API — 100% gratuito, sem chave de API) para expandir
o grafo de mobilidade do NEXO em ~10× (~170–220 nós e ~220–280 arestas), mantendo
geometria curva real das avenidas, cota altimétrica do DEM local e interseção com
os 11 setores de risco SGB 2025.

Saída: data/raw/pelotas/pelotas_road_graph.json
"""

from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path
from typing import Any

import networkx as nx
import numpy as np
import requests
from shapely.geometry import LineString, Point, shape

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data" / "raw" / "pelotas" / "pelotas_road_graph.json"
DEM_PATH = ROOT / "data" / "raw" / "pelotas" / "pelotas_dem_grid.json"
SGB_PATH = ROOT / "data" / "raw" / "pelotas" / "sgb_risco_2025.geojson"
DASH_PATH = ROOT / "dashboard" / "data" / "pelotas_dashboard.json"

OVERPASS_URLS = [
    "https://lz4.overpass-api.de/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
RAW_CACHE_PATH = Path("/tmp/pelotas_osm_raw.json")

# Bbox urbano + Laranjal + Colônia Z3 + Vila Princesa + Colônia Rural
BBOX = (-31.835, -52.455, -31.595, -52.140)

CORE_NODES: dict[str, dict[str, Any]] = {
    "HUB_DEFESA_CIVIL": {
        "name": "Hub Central Defesa Civil / Prefeitura (Centro)",
        "kind": "hub",
        "lat": -31.7654,
        "lon": -52.3376,
    },
    "HOSP_PS_HE": {
        "name": "Pronto Socorro Municipal / HE-UFPel",
        "kind": "hospital",
        "lat": -31.7689,
        "lon": -52.3458,
    },
    "UPA_AREAL": {
        "name": "UPA Areal / Corredor Av. Domingos de Almeida",
        "kind": "hospital",
        "lat": -31.7568,
        "lon": -52.3095,
    },
    "HUB_TRES_VENDAS": {
        "name": "Entroncamento Av. Fernando Osório (Três Vendas)",
        "kind": "corridor",
        "lat": -31.7240,
        "lon": -52.3360,
    },
    "PONTE_ARROIO_PELOTAS": {
        "name": "Ponte sobre Arroio Pelotas (Av. Adolfo Fetter)",
        "kind": "bridge",
        "lat": -31.7582,
        "lon": -52.2785,
    },
    "ZONA_RURAL_COLONIA": {
        "name": "Zona Rural / Colônia Pelotense (UBS Gruppelli)",
        "kind": "community",
        "lat": -31.6050,
        "lon": -52.4250,
    },
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


def polyline_length_km(coords: list[list[float]]) -> float:
    total = 0.0
    for i in range(len(coords) - 1):
        total += haversine_km(coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1])
    return max(0.05, total)


def subsample_coords(coords: list[list[float]], max_pts: int = 8) -> list[list[float]]:
    if len(coords) <= max_pts:
        return [[round(c[0], 5), round(c[1], 5)] for c in coords]
    idxs = np.linspace(0, len(coords) - 1, max_pts).round().astype(int)
    seen = []
    for idx in idxs:
        pt = [round(coords[idx][0], 5), round(coords[idx][1], 5)]
        if not seen or seen[-1] != pt:
            seen.append(pt)
    return seen


def fetch_osm_arterials() -> dict[str, Any]:
    if RAW_CACHE_PATH.exists():
        print(f"Usando cache OSM local: {RAW_CACHE_PATH}")
        return json.loads(RAW_CACHE_PATH.read_text(encoding="utf-8"))
    s, w, n, e = BBOX
    query = f"""
    [out:json][timeout:45];
    (
      way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]({s},{w},{n},{e});
      way["highway"="unclassified"](-31.78,-52.31,-31.67,-52.14);
      way["highway"="unclassified"](-31.71,-52.45,-31.595,-52.34);
    );
    out body;
    >;
    out skel qt;
    """
    last_err = None
    for url in OVERPASS_URLS:
        try:
            print(f"Consultando Overpass API gratuita: {url} ...")
            resp = requests.post(url, data={"data": query}, timeout=55, headers={"User-Agent": "NEXO-Pelotas-Hackathon/1.0"})
            if resp.status_code == 200:
                payload = resp.json()
                if payload.get("elements"):
                    print(f"Recebidos {len(payload['elements'])} elementos OSM.")
                    RAW_CACHE_PATH.write_text(json.dumps(payload), encoding="utf-8")
                    return payload
            last_err = f"HTTP {resp.status_code}"
        except Exception as exc:
            last_err = str(exc)
    raise RuntimeError(f"Falha ao consultar Overpass API: {last_err}")


def load_dem_sampler():
    if not DEM_PATH.exists():
        return lambda lat, lon: 5.0
    dem_json = json.loads(DEM_PATH.read_text(encoding="utf-8"))
    elev = np.array(dem_json["elevation_m"], dtype=float)
    lats = np.array(dem_json["lats"], dtype=float)
    lons = np.array(dem_json["lons"], dtype=float)

    def sample(lat: float, lon: float) -> float:
        i = int(np.argmin(np.abs(lats - lat)))
        j = int(np.argmin(np.abs(lons - lon)))
        val = float(elev[i, j])
        return val if np.isfinite(val) else 5.0

    return sample


def load_sgb_polygons() -> list[tuple[str, Any, str]]:
    if not SGB_PATH.exists():
        return []
    geo = json.loads(SGB_PATH.read_text(encoding="utf-8"))
    out = []
    for feat in geo.get("features", []):
        props = feat.get("properties", {})
        sid = props.get("num_setor")
        if sid:
            out.append((sid, shape(feat["geometry"]), props.get("grau_risco", "Alto")))
    return out


def cluster_nodes_by_radius(
    raw_g: nx.Graph,
    node_coords: dict[Any, tuple[float, float]],
    radius_km: float,
) -> tuple[nx.Graph, dict[str, tuple[float, float]]]:
    """Agrupa nós muito próximos (ex.: avenidas duplicadas e rótulas) em um único entroncamento."""
    # Ordena nós por grau decrescente para manter cruzamentos principais como centróides
    nodes_sorted = sorted(raw_g.nodes(), key=lambda x: -raw_g.degree(x))
    cell_deg = max(0.0005, radius_km / 111.0)
    buckets: dict[tuple[int, int], list[str]] = defaultdict(list)
    cluster_centers: dict[str, tuple[float, float]] = {}
    node_to_cluster: dict[Any, str] = {}
    cid_counter = 0

    for nid in nodes_sorted:
        lat, lon = node_coords[nid]
        gx, gy = int(lat / cell_deg), int(lon / cell_deg)
        found = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for cid in buckets.get((gx + dx, gy + dy), ()):
                    clat, clon = cluster_centers[cid]
                    if haversine_km(lat, lon, clat, clon) <= radius_km:
                        found = cid
                        break
                if found:
                    break
            if found:
                break
        if found is None:
            cid_counter += 1
            found = f"N_{cid_counter:04d}"
            cluster_centers[found] = (lat, lon)
            buckets[(gx, gy)].append(found)
        node_to_cluster[nid] = found

    cg = nx.Graph()
    for cid, (lat, lon) in cluster_centers.items():
        cg.add_node(cid, lat=lat, lon=lon)

    for u, v, data in raw_g.edges(data=True):
        cu, cv = node_to_cluster[u], node_to_cluster[v]
        if cu == cv:
            continue
        coords = list(data.get("coords", [list(cluster_centers[cu]), list(cluster_centers[cv])]))
        length_km = float(data.get("length_km", polyline_length_km(coords)))
        # Mantém a aresta mais curta/importante entre o mesmo par de clusters
        if cg.has_edge(cu, cv):
            if length_km < cg[cu][cv]["length_km"]:
                cg[cu][cv].update(
                    length_km=length_km,
                    name=data.get("name", cg[cu][cv]["name"]),
                    highway=data.get("highway", cg[cu][cv]["highway"]),
                    coords=coords,
                )
        else:
            cg.add_edge(
                cu,
                cv,
                length_km=length_km,
                name=data.get("name", "Via Arterial"),
                highway=data.get("highway", "tertiary"),
                coords=coords,
            )
    return cg, cluster_centers


def contract_degree2(g: nx.Graph, protected: set[str], max_edge_km: float = 2.6) -> nx.Graph:
    """Contrai nós de grau 2 preservando a polilinha curva da avenida."""
    g = g.copy()
    changed = True
    while changed:
        changed = False
        for nid in list(g.nodes()):
            if nid in protected or not g.has_node(nid) or g.degree(nid) != 2:
                continue
            nbrs = list(g.neighbors(nid))
            if len(nbrs) != 2 or nbrs[0] == nbrs[1]:
                continue
            u, v = nbrs
            if g.has_edge(u, v):
                continue
            e1 = g[u][nid]
            e2 = g[nid][v]
            total_len = e1["length_km"] + e2["length_km"]
            if total_len > max_edge_km:
                continue

            # Junta polilinhas na direção correta (u -> nid -> v)
            p_u = (g.nodes[u]["lat"], g.nodes[u]["lon"])
            p_m = (g.nodes[nid]["lat"], g.nodes[nid]["lon"])
            p_v = (g.nodes[v]["lat"], g.nodes[v]["lon"])

            c1 = list(e1["coords"])
            if haversine_km(c1[0][0], c1[0][1], p_u[0], p_u[1]) > haversine_km(c1[-1][0], c1[-1][1], p_u[0], p_u[1]):
                c1.reverse()
            c2 = list(e2["coords"])
            if haversine_km(c2[0][0], c2[0][1], p_m[0], p_m[1]) > haversine_km(c2[-1][0], c2[-1][1], p_m[0], p_m[1]):
                c2.reverse()

            merged_coords = subsample_coords(c1 + c2[1:], max_pts=8)
            # Prefere nome real da via
            name = e1["name"] if e1["name"] != "Via Arterial" else e2["name"]
            hw_rank = {"motorway": 5, "trunk": 4, "primary": 3, "secondary": 2, "tertiary": 1, "unclassified": 0}
            hw = e1["highway"] if hw_rank.get(e1["highway"], 0) >= hw_rank.get(e2["highway"], 0) else e2["highway"]

            g.remove_node(nid)
            g.add_edge(u, v, length_km=round(total_len, 3), name=name, highway=hw, coords=merged_coords)
            changed = True
    return g


def build_pelotas_road_graph() -> dict[str, Any]:
    osm = fetch_osm_arterials()
    dash = json.loads(DASH_PATH.read_text(encoding="utf-8"))
    sectors = dash["sgb_sectors"]["items"]
    shelters = dash["shelters_may2024"] if isinstance(dash["shelters_may2024"], list) else dash["shelters_may2024"]["items"]

    osm_nodes: dict[int, tuple[float, float]] = {}
    ways = []
    for el in osm["elements"]:
        if el["type"] == "node":
            osm_nodes[el["id"]] = (float(el["lat"]), float(el["lon"]))
        elif el["type"] == "way" and len(el.get("nodes", [])) >= 2:
            ways.append(el)

    raw_g = nx.Graph()
    for w in ways:
        tags = w.get("tags", {})
        hw = tags.get("highway", "tertiary")
        name = tags.get("name") or tags.get("ref") or f"Corredor {hw.title()}"
        nds = [n for n in w["nodes"] if n in osm_nodes]
        for i in range(len(nds) - 1):
            u, v = nds[i], nds[i + 1]
            if u == v:
                continue
            lat1, lon1 = osm_nodes[u]
            lat2, lon2 = osm_nodes[v]
            d = haversine_km(lat1, lon1, lat2, lon2)
            raw_g.add_node(u, lat=lat1, lon=lon1)
            raw_g.add_node(v, lat=lat2, lon=lon2)
            if not raw_g.has_edge(u, v) or d < raw_g[u][v]["length_km"]:
                raw_g.add_edge(u, v, length_km=d, name=name, highway=hw, coords=[[lat1, lon1], [lat2, lon2]])

    # Mantém a maior componente conectada
    largest_cc = max(nx.connected_components(raw_g), key=len)
    raw_g = raw_g.subgraph(largest_cc).copy()
    raw_coords = {n: (raw_g.nodes[n]["lat"], raw_g.nodes[n]["lon"]) for n in raw_g.nodes()}
    print(f"Grafo OSM bruto conectado: {raw_g.number_of_nodes()} nós, {raw_g.number_of_edges()} arestas")

    # Simplifica em estágios até atingir o alvo de ~10x (~160-200 nós de vias + 25 âncoras = ~185-225 nós)
    # 1. Contrai grau 2 no grafo bruto
    g_step = contract_degree2(raw_g, protected=set(), max_edge_km=1.4)
    print(f"Após 1ª contração grau-2: {g_step.number_of_nodes()} nós, {g_step.number_of_edges()} arestas")

    # 2. Clusteriza cruzamentos muito próximos com raio adaptativo para mirar ~155–185 nós viários
    best_g = g_step
    for radius in (0.14, 0.22, 0.30, 0.40, 0.52, 0.65, 0.78, 0.90):
        coords_map = {n: (best_g.nodes[n]["lat"], best_g.nodes[n]["lon"]) for n in best_g.nodes()}
        cg, _ = cluster_nodes_by_radius(best_g, coords_map, radius_km=radius)
        # Mantém maior componente
        lcc = max(nx.connected_components(cg), key=len)
        cg = cg.subgraph(lcc).copy()
        cg = contract_degree2(cg, protected=set(), max_edge_km=2.4)
        # Poda pontas soltas muito curtas (< 0.55 km) que não estão perto de nenhum setor/abrigo
        anchors = [(m["lat"], m["lon"]) for m in CORE_NODES.values()] + [
            (s["centroid"][0], s["centroid"][1]) for s in sectors
        ] + [(sh["lat"], sh["lon"]) for sh in shelters]
        for _ in range(2):
            for nid in list(cg.nodes()):
                if cg.has_node(nid) and cg.degree(nid) == 1:
                    nbr = next(cg.neighbors(nid))
                    nlat, nlon = cg.nodes[nid]["lat"], cg.nodes[nid]["lon"]
                    min_anchor_d = min(haversine_km(nlat, nlon, a[0], a[1]) for a in anchors)
                    if cg[nid][nbr]["length_km"] < 0.8 and min_anchor_d > 1.0:
                        cg.remove_node(nid)
        best_g = cg
        print(f"  raio={radius:.2f} km -> {best_g.number_of_nodes()} nós, {best_g.number_of_edges()} arestas")
        if best_g.number_of_nodes() <= 155:
            break

    # 3. Constrói grafo final nomeado + ancora CORE_NODES, 11 setores SGB e 8 abrigos
    dem_sample = load_dem_sampler()
    sgb_polys = load_sgb_polygons()

    # Renomeia nós viários de forma limpa (J_001, J_002, ...)
    old_to_new = {nid: f"J_{i:03d}" for i, nid in enumerate(sorted(best_g.nodes()), start=1)}
    final_nodes: dict[str, dict[str, Any]] = {}
    for old_id, new_id in old_to_new.items():
        lat = round(float(best_g.nodes[old_id]["lat"]), 5)
        lon = round(float(best_g.nodes[old_id]["lon"]), 5)
        # Nomeia entroncamento pelas vias incidentes
        inc_names = []
        for nbr in best_g.neighbors(old_id):
            nm = best_g[old_id][nbr]["name"]
            if nm not in inc_names:
                inc_names.append(nm)
        jname = " × ".join(inc_names[:2]) if inc_names else f"Entroncamento {new_id}"
        final_nodes[new_id] = {
            "name": jname,
            "kind": "junction",
            "lat": lat,
            "lon": lon,
            "elev_m": round(dem_sample(lat, lon), 1),
        }

    final_edges: list[dict[str, Any]] = []
    edge_idx = 0

    def make_edge(u: str, v: str, name: str, coords: list[list[float]], highway: str, force_sectors: list[str] | None = None, force_threshold: float | None = None) -> dict[str, Any]:
        nonlocal edge_idx
        edge_idx += 1
        pts = subsample_coords(coords, max_pts=8)
        # Garante extremidades exatas dos nós u e v
        pts[0] = [final_nodes[u]["lat"], final_nodes[u]["lon"]]
        pts[-1] = [final_nodes[v]["lat"], final_nodes[v]["lon"]]
        length = round(polyline_length_km(pts), 2)

        # Elevação mínima e média ao longo do trecho (DEM real)
        elevs = [dem_sample(p[0], p[1]) for p in pts]
        min_elev = round(min(elevs), 1)
        mean_elev = round(float(np.mean(elevs)), 1)

        # Interseção real com polígonos SGB 2025
        line_geom = LineString([(p[1], p[0]) for p in pts])  # shapely (lon, lat)
        affected: list[str] = list(force_sectors or [])
        for sid, poly, _ in sgb_polys:
            if sid in affected:
                continue
            # ~0.0032 deg ≈ 320m
            if line_geom.intersects(poly) or line_geom.distance(poly) <= 0.0032:
                affected.append(sid)

        if force_threshold is not None:
            crit = force_threshold
        elif "RS_PELOTAS_SR_010_SGB" in affected:
            crit = 0.56
        elif "RS_PELOTAS_SR_005_SGB" in affected or "RS_PELOTAS_SR_006_SGB" in affected:
            crit = 0.64 if min_elev <= 3.0 else 0.72
        elif affected:
            crit = 0.68 if min_elev <= 3.5 else 0.75
        elif min_elev <= 2.0:
            crit = 0.72
        elif highway in ("motorway", "trunk"):
            crit = 0.94
        else:
            crit = 0.90 if min_elev >= 5.0 else 0.84

        return {
            "id": f"E_{edge_idx:04d}",
            "u": u,
            "v": v,
            "name": name,
            "highway": highway,
            "length_km": length,
            "min_elev_m": min_elev,
            "mean_elev_m": mean_elev,
            "affected_by_sectors": affected,
            "critical_threshold": round(crit, 2),
            "coords": pts,
        }

    for u, v, data in best_g.edges(data=True):
        nu, nv = old_to_new[u], old_to_new[v]
        c = list(data["coords"])
        # Alinha sentido da polilinha com nu -> nv
        if haversine_km(c[0][0], c[0][1], final_nodes[nu]["lat"], final_nodes[nu]["lon"]) > haversine_km(
            c[-1][0], c[-1][1], final_nodes[nu]["lat"], final_nodes[nu]["lon"]
        ):
            c.reverse()
        final_edges.append(make_edge(nu, nv, data["name"], c, data["highway"]))

    junction_ids = list(final_nodes.keys())

    def nearest_junctions(lat: float, lon: float, k: int = 1) -> list[tuple[str, float]]:
        dists = [(jid, haversine_km(lat, lon, final_nodes[jid]["lat"], final_nodes[jid]["lon"])) for jid in junction_ids]
        dists.sort(key=lambda x: x[1])
        return dists[:k]

    # Ancora os 6 CORE_NODES nos entroncamentos reais
    for cid, meta in CORE_NODES.items():
        final_nodes[cid] = {**meta, "elev_m": round(dem_sample(meta["lat"], meta["lon"]), 1)}
        k_conn = 1 if cid == "ZONA_RURAL_COLONIA" else 2
        for jid, d_km in nearest_junctions(meta["lat"], meta["lon"], k=k_conn):
            force_sec = ["RS_PELOTAS_SR_009_SGB", "RS_PELOTAS_SR_007_SGB"] if cid == "ZONA_RURAL_COLONIA" else None
            force_th = 0.65 if cid == "ZONA_RURAL_COLONIA" else (0.95 if cid in ("HUB_DEFESA_CIVIL", "HOSP_PS_HE", "UPA_AREAL", "HUB_TRES_VENDAS") else None)
            final_edges.append(
                make_edge(
                    cid,
                    jid,
                    f"Acesso {meta['name'].split('(')[0].strip()}",
                    [[meta["lat"], meta["lon"]], [final_nodes[jid]["lat"], final_nodes[jid]["lon"]]],
                    "connector",
                    force_sectors=force_sec,
                    force_threshold=force_th,
                )
            )

    # Ancora os 11 setores SGB (mantendo Z3 / SR_010 com acesso único litorâneo realista!)
    for s in sectors:
        sid = s["id"]
        slat, slon = float(s["centroid"][0]), float(s["centroid"][1])
        final_nodes[sid] = {
            "name": s["short_name"],
            "kind": "sector",
            "lat": round(slat, 5),
            "lon": round(slon, 5),
            "people_estimated": int(s.get("people_estimated", 0)),
            "elev_m": round(dem_sample(slat, slon), 1),
        }
        # Colônia Z3 (SR_010) e Balsa/Engenho (SR_005) e Laranjal orla (SR_006) têm gargalo de acesso único/crítico
        single_access = sid in ("RS_PELOTAS_SR_010_SGB", "RS_PELOTAS_SR_005_SGB", "RS_PELOTAS_SR_006_SGB")
        k_conn = 1 if single_access else 2
        for idx_c, (jid, _) in enumerate(nearest_junctions(slat, slon, k=k_conn)):
            th = 0.56 if sid == "RS_PELOTAS_SR_010_SGB" else (0.64 if sid in ("RS_PELOTAS_SR_005_SGB", "RS_PELOTAS_SR_006_SGB") else 0.72 + 0.03 * idx_c)
            road_lbl = (
                "Estrada da Colônia Z3 (Acesso litorâneo único)"
                if sid == "RS_PELOTAS_SR_010_SGB"
                else f"Acesso {s['short_name'].split('—')[0].strip()}"
            )
            final_edges.append(
                make_edge(
                    sid,
                    jid,
                    road_lbl,
                    [[slat, slon], [final_nodes[jid]["lat"], final_nodes[jid]["lon"]]],
                    "sector_access",
                    force_sectors=[sid],
                    force_threshold=th,
                )
            )

    # Ancora os 8 abrigos oficiais de mai/2024 diretamente na malha viária!
    for idx_sh, sh in enumerate(shelters, start=1):
        sh_id = f"SHELTER_{idx_sh}"
        sh_lat, sh_lon = float(sh["lat"]), float(sh["lon"])
        final_nodes[sh_id] = {
            "name": sh["name"],
            "kind": "shelter",
            "lat": round(sh_lat, 5),
            "lon": round(sh_lon, 5),
            "elev_m": round(dem_sample(sh_lat, sh_lon), 1),
        }
        jid, _ = nearest_junctions(sh_lat, sh_lon, k=1)[0]
        final_edges.append(
            make_edge(
                sh_id,
                jid,
                f"Acesso Abrigo {sh['name'].split('—')[0].strip()}",
                [[sh_lat, sh_lon], [final_nodes[jid]["lat"], final_nodes[jid]["lon"]]],
                "shelter_access",
            )
        )

    # Validação de conectividade total
    check_g = nx.Graph()
    for nid in final_nodes:
        check_g.add_node(nid)
    for e in final_edges:
        check_g.add_edge(e["u"], e["v"], weight=e["length_km"])
    assert nx.is_connected(check_g), "Grafo final não é totalmente conectado!"

    payload = {
        "source": "OpenStreetMap Overpass API (malha arterial/coletora simplificada de Pelotas) + DEM Terrarium + SGB 2025",
        "license": "ODbL / OpenStreetMap contributors",
        "bbox": list(BBOX),
        "node_count": len(final_nodes),
        "edge_count": len(final_edges),
        "nodes": final_nodes,
        "edges": final_edges,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Salvo com sucesso em {OUT_PATH} ({OUT_PATH.stat().st_size / 1024:.1f} KB)")
    print(f"Total final: {len(final_nodes)} nós, {len(final_edges)} arestas (conectado={nx.is_connected(check_g)})")
    return payload


if __name__ == "__main__":
    build_pelotas_road_graph()
