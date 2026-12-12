"use client";

import type { AlertSeverity } from "@/data/alert-demo";
import { alertSeverities } from "@/data/alert-demo";

import { DashboardIcon } from "../icon";

interface AlertSeverityPickerProps {
  onChange: (severity: AlertSeverity) => void;
  value: AlertSeverity;
}

export function AlertSeverityPicker({
  onChange,
  value,
}: AlertSeverityPickerProps) {
  return (
    <fieldset className="alert-form-fieldset">
      <legend>Nível do alerta</legend>
      <div className="severity-options">
        {alertSeverities.map((severity) => (
          <label
            className={`severity-option severity-${severity.id} ${
              value === severity.id ? "severity-option-selected" : ""
            }`.trim()}
            key={severity.id}
          >
            <input
              checked={value === severity.id}
              name="severity"
              onChange={() => onChange(severity.id)}
              type="radio"
              value={severity.id}
            />
            <DashboardIcon name={severity.icon} size={22} />
            <span>{severity.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
