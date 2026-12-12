"use client";

import { useState } from "react";

import { mapLayers, type MapLayer } from "@/data/map-demo";

import { DashboardIcon } from "../icon";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
} from "../ui";
import { IllustrativeMap } from "./illustrative-map";
import { MapFeatureList } from "./map-feature-list";
import { MapLayerLegend } from "./map-layer-legend";
import { MapLayerSelector } from "./map-layer-selector";

export function MapPanel() {
  const [activeLayer, setActiveLayer] = useState<MapLayer>(mapLayers[1]);
  const [showList, setShowList] = useState(false);

  return (
    <DashboardCard
      className="map-panel"
      id="mapa-da-cidade"
      labelledBy="city-map-title"
    >
      <DashboardSectionHeading
        action={
          <DashboardButton
            aria-pressed={showList}
            onClick={() => setShowList((visible) => !visible)}
            variant="subtle"
          >
            {showList ? "Ver no mapa" : "Ver como lista"}
          </DashboardButton>
        }
        id="city-map-title"
        title="Mapa da cidade"
      />
      <MapLayerSelector
        activeLayer={activeLayer}
        layers={mapLayers}
        onSelect={(layer) => setActiveLayer(layer)}
      />
      {showList ? (
        <MapFeatureList layer={activeLayer} />
      ) : (
        <IllustrativeMap layer={activeLayer} />
      )}
      <MapLayerLegend layer={activeLayer} />
      <p className="map-demo-caption">
        <DashboardIcon name="alert-severe" size={16} />
        Mapa ilustrativo. As áreas e pontos não representam dados operacionais.
      </p>
    </DashboardCard>
  );
}
