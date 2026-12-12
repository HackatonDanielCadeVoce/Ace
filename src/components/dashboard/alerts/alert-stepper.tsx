const steps = ["Escrever", "Revisar alcance", "Confirmar envio"] as const;

export function AlertStepper() {
  return (
    <ol aria-label="Etapas do alerta" className="alert-stepper">
      {steps.map((step, index) => (
        <li
          aria-current={index === 0 ? "step" : undefined}
          aria-disabled={index > 0 ? "true" : undefined}
          className={index === 0 ? "alert-step-current" : "alert-step-pending"}
          key={step}
          title={index > 0 ? "Etapa ainda em preparação" : undefined}
        >
          <span>{index + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}
