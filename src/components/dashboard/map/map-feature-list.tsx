import type { MapLayer } from "@/data/map-demo";

interface MapFeatureListProps {
  layer: MapLayer;
}

export function MapFeatureList({ layer }: MapFeatureListProps) {
  return (
    <section
      aria-label={`Lista equivalente: ${layer.label}`}
      className="map-feature-list"
    >
      <h3>{layer.label} — lista do mapa</h3>
      <ul>
        {layer.features.map((feature) => (
          <li key={feature.title}>
            <strong>{feature.title}</strong>
            <span>{feature.details}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
