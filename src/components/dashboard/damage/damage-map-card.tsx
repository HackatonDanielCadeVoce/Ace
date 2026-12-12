import { mapLayers, type MapLayer } from "@/data/map-demo";

import { DashboardCard, DashboardSectionHeading } from "../ui";
import { IllustrativeMap } from "../map/illustrative-map";
import { MapLayerLegend } from "../map/map-layer-legend";

function getDamageLayer(): MapLayer {
  const layer = mapLayers.find((item) => item.id === "damage");
  if (!layer) {
    throw new Error("A camada de danos não está configurada.");
  }
  return layer;
}

const damageLayer = getDamageLayer();

export function DamageMapCard() {
  return (
    <DashboardCard
      className="damage-map-card"
      labelledBy="damage-map-title"
    >
      <DashboardSectionHeading
        id="damage-map-title"
        title="Onde houve danos"
      />
      <IllustrativeMap layer={damageLayer} />
      <MapLayerLegend layer={damageLayer} />
    </DashboardCard>
  );
}
