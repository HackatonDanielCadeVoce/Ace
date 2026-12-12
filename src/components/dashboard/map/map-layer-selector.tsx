"use client";

import type { MapLayer } from "@/data/map-demo";

import { DashboardIcon } from "../icon";
import { DashboardButton } from "../ui";

interface MapLayerSelectorProps {
  activeLayer: MapLayer;
  onSelect: (layer: MapLayer) => void;
  layers: readonly MapLayer[];
}

export function MapLayerSelector({
  activeLayer,
  layers,
  onSelect,
}: MapLayerSelectorProps) {
  return (
    <div aria-label="Camadas do mapa" className="map-layer-selector" role="group">
      {layers.map((layer) => (
        <DashboardButton
          aria-pressed={activeLayer.id === layer.id}
          key={layer.id}
          onClick={() => onSelect(layer)}
          variant="map-layer"
        >
          <DashboardIcon name={layer.icon} size={18} />
          {layer.label}
        </DashboardButton>
      ))}
    </div>
  );
}
