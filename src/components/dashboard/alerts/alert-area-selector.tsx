"use client";

import { DashboardButton } from "../ui";

interface AlertAreaOption {
  id: string;
  name: string;
}

interface AlertAreaSelectorProps {
  areas: AlertAreaOption[];
  onChange: (areas: string[]) => void;
  value: readonly string[];
}

export function AlertAreaSelector({
  areas,
  onChange,
  value,
}: AlertAreaSelectorProps) {
  function toggleArea(areaId: string) {
    onChange(
      value.includes(areaId)
        ? value.filter((selectedArea) => selectedArea !== areaId)
        : [...value, areaId],
    );
  }

  function removeArea(areaId: string) {
    onChange(value.filter((selectedArea) => selectedArea !== areaId));
  }

  const selectedAreas = value.flatMap((id) => {
    const area = areas.find((option) => option.id === id);
    return area ? [area] : [];
  });

  return (
    <fieldset aria-describedby="alert-areas-hint" className="alert-form-fieldset">
      <legend>Áreas atingidas</legend>
      <div aria-label="Áreas selecionadas" className="selected-areas">
        {selectedAreas.map((area) => (
          <span className="area-chip" key={area.id}>
            {area.name}
            <DashboardButton
              aria-label={`Remover ${area.name}`}
              className="area-chip-remove"
              onClick={() => removeArea(area.id)}
              variant="subtle"
            >
              ×
            </DashboardButton>
          </span>
        ))}
        <details className="area-picker">
          <summary>+ Selecionar áreas</summary>
          <div className="area-picker-options">
            {areas.map((area) => (
              <label key={area.id}>
                <input
                  checked={value.includes(area.id)}
                  onChange={() => toggleArea(area.id)}
                  type="checkbox"
                />
                {area.name}
              </label>
            ))}
            {areas.length === 0 && (
              <span>Nenhuma área pública válida cadastrada.</span>
            )}
          </div>
        </details>
      </div>
      <p className="form-field-hint" id="alert-areas-hint">
        A publicação usa somente áreas públicas cadastradas e dentro da validade.
        Não há estimativa populacional nesta etapa.
      </p>
    </fieldset>
  );
}
