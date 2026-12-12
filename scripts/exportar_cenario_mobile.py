"""Exporta o cenário padrão do painel NEXO para consulta offline no app."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory

from backend.db import MunicipalDB
from backend.schemas import SimulationRequest
from prediction_engine import TerritorialOrchestrator


def main() -> None:
    parametros = SimulationRequest().model_dump()
    with TemporaryDirectory() as pasta:
        db = MunicipalDB(Path(pasta) / "nexo.db")
        motor = TerritorialOrchestrator(db.bundle["sgb_sectors"]["items"])
        resultado = motor.run(**parametros, shelters=db.list_shelters(), blocked_reports=db.list_reports())

    inundacao = resultado["models"]["connected_flood"]
    incerteza = resultado["uncertainty"]
    mobilidade = resultado["mobility_graph"]
    cenario = {
        "parametros": parametros,
        "resumo": {
            "expostos_p10": incerteza["total_exposed_p10"],
            "expostos_p50": incerteza["total_exposed_p50"],
            "expostos_p90": incerteza["total_exposed_p90"],
            "area_km2": inundacao["flooded_area_km2"],
            "profundidade_max_m": inundacao["max_simulated_depth_m"],
        },
        "mancha": inundacao["plume"],
        "areas": [
            {
                "id": setor["territory_id"],
                "frequencia": setor["hazard"]["scenario_inundation_frequency"],
                "expostos": setor["exposure"]["population"],
                "profundidade_m": setor["hazard"]["estimated_depth_m"],
                "isolada": setor["impact"]["is_isolated"],
            }
            for setor in resultado["sectors"]
        ],
        "vias": [
            {"id": via["id"], "nome": via["name"], "situacao": via["status"], "coords": via["coords"]}
            for via in mobilidade["edges"]
        ],
        "isoladas": [comunidade["name"] for comunidade in mobilidade["isolated_communities"]],
    }
    print(json.dumps(cenario, ensure_ascii=False, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    main()
