import type { MapLayer } from "@/data/map-demo";

interface MapLayerLegendProps {
  layer: MapLayer;
}

export function MapLayerLegend({ layer }: MapLayerLegendProps) {
  return (
    <ul aria-label="Legenda do mapa" className="map-layer-legend">
      {layer.legend.map((item) => (
        <li key={item.label}>
          <span aria-hidden="true" className={`map-legend-marker marker-${item.marker}`} />
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}
