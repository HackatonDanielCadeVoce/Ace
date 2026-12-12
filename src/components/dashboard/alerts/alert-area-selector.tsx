"use client";

import { alertAreas } from "@/data/alert-demo";

import { DashboardButton } from "../ui";

interface AlertAreaSelectorProps {
  onChange: (areas: string[]) => void;
  value: readonly string[];
}

export function AlertAreaSelector({
  onChange,
  value,
}: AlertAreaSelectorProps) {
  function toggleArea(area: string) {
    if (area === alertAreas[0]) {
      onChange(value.includes(area) ? [] : [area]);
      return;
    }

    const selected = value.filter((selectedArea) => selectedArea !== alertAreas[0]);
    onChange(
      selected.includes(area)
        ? selected.filter((selectedArea) => selectedArea !== area)
        : [...selected, area],
    );
  }

  function removeArea(area: string) {
    onChange(value.filter((selectedArea) => selectedArea !== area));
  }

  return (
    <fieldset aria-describedby="alert-areas-hint" className="alert-form-fieldset">
      <legend>Áreas atingidas</legend>
      <div aria-label="Áreas selecionadas" className="selected-areas">
        {value.map((area) => (
          <span className="area-chip" key={area}>
            {area}
            <DashboardButton
              aria-label={`Remover ${area}`}
              className="area-chip-remove"
              onClick={() => removeArea(area)}
              variant="subtle"
            >
              ×
            </DashboardButton>
          </span>
        ))}
        <details className="area-picker">
          <summary>+ Selecionar áreas</summary>
          <div className="area-picker-options">
            {alertAreas.map((area) => (
              <label key={area}>
                <input
                  checked={value.includes(area)}
                  onChange={() => toggleArea(area)}
                  type="checkbox"
                />
                {area}
              </label>
            ))}
          </div>
        </details>
      </div>
      <p className="form-field-hint" id="alert-areas-hint">
        Alcance e população estimada só estarão disponíveis após a integração
        geográfica.
      </p>
    </fieldset>
  );
}
