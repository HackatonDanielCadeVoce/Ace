import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from prediction_engine import TerritorialOrchestrator

def main():
    p = json.load(sys.stdin)
    bundle = json.loads((ROOT / 'dashboard/data/pelotas_dashboard.json').read_text(encoding='utf-8'))
    result = TerritorialOrchestrator(bundle['sgb_sectors']['items']).run(hazard_mode='compound', water_level_rel_m=p['water'], rain_24h_mm=p['rain'], wind_sse_kmh=p['wind'], horizon_hours=p['horizon'], n_scenarios=60, shelters=[], blocked_reports=[])
    flood = result['models']['connected_flood']
    if flood['dem_source'] == 'Grade paramétrica fallback':
        raise RuntimeError('Grade altimétrica real indisponível')
    output = {
        'parametros': {'hazard_mode': 'compound', 'water_level_rel_m': p['water'], 'rain_24h_mm': p['rain'], 'wind_sse_kmh': p['wind'], 'balance_90d_mm': -40, 'horizon_hours': p['horizon'], 'n_scenarios': 60},
        'resumo': {'expostos_p10': result['uncertainty']['total_exposed_p10'], 'expostos_p50': result['uncertainty']['total_exposed_p50'], 'expostos_p90': result['uncertainty']['total_exposed_p90'], 'area_km2': flood['flooded_area_km2'], 'profundidade_max_m': flood['max_simulated_depth_m']},
        'mancha': flood['plume'],
        'areas': [{'id': item['territory_id'], 'frequencia': item['hazard']['scenario_inundation_frequency'], 'expostos': item['exposure']['population'], 'profundidade_m': item['hazard']['estimated_depth_m'] or 0, 'isolada': item['impact']['is_isolated']} for item in result['sectors']],
        'vias': [{'id': edge['id'], 'nome': edge['name'], 'situacao': edge['status'], 'coords': edge['coords']} for edge in result['mobility_graph']['edges']],
        'isoladas': [item['name'] for item in result['mobility_graph']['isolated_communities']],
    }
    json.dump(output, sys.stdout, ensure_ascii=True, allow_nan=False)


if __name__ == '__main__':
    main()
