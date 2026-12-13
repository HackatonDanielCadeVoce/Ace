"use client";

import {
  FormEvent,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import {
  DashboardButton,
  DashboardCard,
  DashboardSectionHeading,
  FormField,
} from "@/components/dashboard/ui";

interface StockInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

function StockInput({ label, ...props }: StockInputProps) {
  const id = useId();
  return (
    <FormField id={id} label={label}>
      <input className="form-control" id={id} {...props} />
    </FormField>
  );
}

interface StockSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: { value: string; label: string }[];
}

function StockSelect({ label, options, ...props }: StockSelectProps) {
  const id = useId();
  return (
    <FormField id={id} label={label}>
      <select className="form-control" id={id} {...props}>
        <option value="">Selecione</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

interface MaterialBalance {
  id: string;
  code: string;
  name: string;
  unit: string;
  fractional: boolean;
  deposit_id: string;
  deposit: string;
  balance: string;
  reserved: string;
  physical: string;
}

interface Deposit {
  id: string;
  name: string;
}

interface Family {
  id: string;
  protocol_id: string;
  protocol_number: string;
  neighborhood: string | null;
  label: string;
}

interface Recipient {
  family_occurrence_id: string;
  id: string;
  name: string;
}

interface DeliveryItem {
  materialId: string;
  name: string;
  unit: string;
  planned: number;
  delivered: number;
  returned: number;
}

interface Delivery {
  id: string;
  remessaState?: string | null;
  protocolNumber: string;
  familyOccurrenceId: string;
  familyName: string;
  status: "planejada" | "realizada" | "cancelada";
  plannedAt: string | null;
  deliveredAt: string | null;
  updatedAt: string;
  returnDepositId: string | null;
  receipt: {
    id: string;
    status: "recebido" | "disponivel";
    originalName: string;
  } | null;
  items: DeliveryItem[];
}

interface StockData {
  simulated: boolean;
  materials: MaterialBalance[];
  deposits: Deposit[];
  suppliers: { id: string; name: string }[];
  families: Family[];
  recipients: Recipient[];
  deliveries: Delivery[];
}

interface StockDashboardProps {
  deliveries?: boolean;
  showForm?: boolean;
  initialFamilyOccurrenceValue?: string;
}

type StockAction = "material.create" | "stock.entry" | "stock.transfer";

const emptyData: StockData = {
  simulated: false,
  materials: [],
  deposits: [],
  suppliers: [],
  families: [],
  recipients: [],
  deliveries: [],
};

function localDateTimeValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR");
}

export function StockDashboard({
  deliveries = false,
  showForm = true,
  initialFamilyOccurrenceValue,
}: StockDashboardProps) {
  const [data, setData] = useState<StockData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stockAction, setStockAction] = useState<StockAction>("stock.entry");
  const [plannedRows, setPlannedRows] = useState([0]);
  const [selectedFamily, setSelectedFamily] = useState(
    initialFamilyOccurrenceValue ?? "",
  );
  const [plannedAtDefault, setPlannedAtDefault] = useState(localDateTimeValue);

  useEffect(() => {
    if (initialFamilyOccurrenceValue) {
      setSelectedFamily(initialFamilyOccurrenceValue);
    }
  }, [initialFamilyOccurrenceValue]);

  const endpoint = deliveries ? "/api/entregas" : "/api/estoque";
  const materials = useMemo(
    () => [...new Map(data.materials.map((item) => [item.id, item])).values()],
    [data.materials],
  );

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true);
      setError("");
    }
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Não foi possível carregar os dados.");
      }
      setData({ ...emptyData, ...result });
    } catch (requestError) {
      if (!quiet) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Não foi possível carregar os dados.",
        );
      }
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const update = () => { if (!working && document.visibilityState === "visible") void refresh(true); };
    const timer = setInterval(update, 3000);
    window.addEventListener("remessas-atualizadas", update);
    return () => { clearInterval(timer); window.removeEventListener("remessas-atualizadas", update); };
  }, [refresh, working]);

  async function submitAction(
    action: string,
    payload: Record<string, unknown>,
    successMessage: string,
  ): Promise<boolean> {
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Não foi possível concluir a operação.");
      }
      setNotice(successMessage);
      await refresh();
      return true;
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível concluir a operação.",
      );
      return false;
    } finally {
      setWorking(false);
    }
  }

  async function submitStockForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const reason = String(form.get("reason") ?? "").trim();

    if (stockAction === "material.create") {
      const succeeded = await submitAction(
        stockAction,
        {
          code: form.get("code"),
          name: form.get("name"),
          unit: form.get("unit"),
          fractional: form.get("fractional") === "on",
        },
        "Material cadastrado.",
      );
      if (succeeded) formElement.reset();
      return;
    }

    const quantity = Number(form.get("quantity"));
    if (!Number.isFinite(quantity) || quantity <= 0 || !reason) {
      setError("Informe uma quantidade positiva e a justificativa.");
      return;
    }

    const items = [
      {
        materialId: form.get("materialId"),
        quantity: String(form.get("quantity") ?? ""),
      },
    ];
    const payload: Record<string, unknown> = { reason, items };
    if (stockAction === "stock.entry") {
      payload.depositId = form.get("depositId");
      payload.supplierId = form.get("supplierId") || null;
      const succeeded = await submitAction(stockAction, payload, "Entrada registrada.");
      if (succeeded) formElement.reset();
    } else {
      payload.sourceDepositId = form.get("originDepositId");
      payload.destinationDepositId = form.get("destinationDepositId");
      const succeeded = await submitAction(stockAction, payload, "Transferência registrada.");
      if (succeeded) formElement.reset();
    }
  }

  async function planDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const quantities = form.getAll("quantity").map((value) => String(value ?? "").trim());
    const selectedMaterials = form.getAll("materialId").map((value) => String(value ?? "").trim());
    const plannedAt = String(form.get("plannedAt") ?? "");
    const reason = String(form.get("reason") ?? "").trim();
    const family = data.families.find(
      (item) => `${item.protocol_id}:${item.id}` === selectedFamily,
    );
    const invalidItems =
      selectedMaterials.length === 0 ||
      selectedMaterials.some((materialId, index) => {
        const qty = Number(quantities[index]);
        return !materialId || !Number.isFinite(qty) || qty <= 0;
      });
    if (
      !family ||
      invalidItems ||
      !plannedAt ||
      Number.isNaN(Date.parse(plannedAt)) ||
      reason.length < 3
    ) {
      setError(
        "Selecione família/protocolo, informe material e quantidade positiva, data planejada e justificativa (mín. 3 caracteres).",
      );
      return;
    }
    const succeeded = await submitAction(
      "delivery.plan",
      {
        protocolId: family.protocol_id,
        familyOccurrenceId: family.id,
        plannedAt: new Date(plannedAt).toISOString(),
        reason,
        items: selectedMaterials.map((materialId, index) => ({
          materialId,
          planned: quantities[index],
        })),
      },
      "Entrega planejada.",
    );
    if (succeeded) {
      formElement.reset();
      setPlannedRows([0]);
      setPlannedAtDefault(localDateTimeValue());
      window.dispatchEvent(new Event("remessas-atualizadas"));
    }
  }

  async function returnDelivery(
    event: FormEvent<HTMLFormElement>,
    delivery: Delivery,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const materialId = String(form.get("materialId") ?? "");
    const quantity = Number(form.get("quantity"));
    const reason = String(form.get("reason") ?? "").trim();
    if (!Number.isFinite(quantity) || quantity <= 0 || !reason) {
      setError("Informe uma quantidade devolvida positiva e a justificativa.");
      return;
    }
    await submitAction(
      "delivery.return",
      {
        deliveryId: delivery.id,
        items: [
          {
            materialId,
            quantity: String(form.get("quantity") ?? ""),
          },
        ],
        depositId: delivery.returnDepositId,
        reason,
      },
      "Devolução registrada.",
    );
  }

  if (loading) {
    return <p className="dashboard-feedback">Carregando dados operacionais...</p>;
  }

  return (
    <div className="stock-page">
      {error && <p className="dashboard-feedback error">{error}</p>}
      {notice && <p className="dashboard-feedback success">{notice}</p>}
      {data.simulated && (
        <p className="map-demo-notice">
          A sessão simulada não carrega nem altera dados operacionais.
        </p>
      )}

      {deliveries ? (
        <DashboardCard labelledBy="stock-deliveries-heading">
          <DashboardSectionHeading
            id="stock-deliveries-heading"
            title="Entregas planejadas"
            action={
            <DashboardButton
              type="button"
              variant="secondary"
              onClick={() => void refresh()}
            >
              Atualizar
            </DashboardButton>
            }
          />
          {showForm && !data.simulated && (
            <form className="delivery-plan-form" onSubmit={planDelivery}>
              <StockSelect
                label="Família / protocolo *"
                name="familyOccurrenceId"
                onChange={(event) => setSelectedFamily(event.target.value)}
                options={data.families.map((family) => ({
                  value: `${family.protocol_id}:${family.id}`,
                  label: family.label,
                }))}
                required
                value={selectedFamily}
              />

              <div className="delivery-plan-materials">
                <span className="delivery-plan-section-label">
                  Materiais da entrega *
                </span>
                {plannedRows.map((row, index) => (
                  <div className="delivery-plan-material-row" key={row}>
                    <StockSelect
                      label="Material"
                      name="materialId"
                      options={materials.map((material) => ({
                        value: material.id,
                        label: `${material.name} (${material.unit})`,
                      }))}
                      required
                    />
                    <StockInput
                      label="Quantidade planejada"
                      min="0.001"
                      name="quantity"
                      placeholder="Ex.: 2"
                      required
                      step="any"
                      type="number"
                    />
                    {plannedRows.length > 1 && (
                      <DashboardButton
                        aria-label={`Remover material ${index + 1}`}
                        onClick={() =>
                          setPlannedRows((rows) =>
                            rows.filter((id) => id !== row),
                          )
                        }
                        type="button"
                        variant="secondary"
                      >
                        Remover
                      </DashboardButton>
                    )}
                  </div>
                ))}
                <div>
                  <DashboardButton
                    disabled={plannedRows.length >= 30}
                    onClick={() =>
                      setPlannedRows((rows) => [...rows, Math.max(...rows) + 1])
                    }
                    type="button"
                    variant="secondary"
                  >
                    + Adicionar material
                  </DashboardButton>
                </div>
              </div>

              <div className="delivery-plan-row">
                <StockInput
                  defaultValue={plannedAtDefault}
                  label="Data planejada *"
                  name="plannedAt"
                  required
                  type="datetime-local"
                />
                <StockInput
                  label="Justificativa *"
                  maxLength={500}
                  minLength={3}
                  name="reason"
                  placeholder="Ex.: Reposição emergencial após relato via WhatsApp"
                  required
                />
              </div>

              <div className="delivery-plan-actions">
                <DashboardButton disabled={working} type="submit">
                  {working ? "Planejando…" : "Planejar entrega"}
                </DashboardButton>
              </div>
            </form>
          )}

          <ul className="stock-delivery-list">
            {data.deliveries.map((delivery) => {
              return (
                <li className="stock-delivery" key={delivery.id}>
                  <div className="stock-delivery-heading">
                    <div>
                      <strong>{delivery.protocolNumber}</strong>
                      <span>
                        {delivery.familyName} · Planejada para{" "}
                        {delivery.plannedAt
                          ? formatDate(delivery.plannedAt)
                          : "data não informada"}
                      </span>
                    </div>
                    <span className={`status-pill ${delivery.status}`}>
                      {delivery.status}
                    </span>
                  </div>

                  <ul className="stock-delivery-items">
                    {delivery.items.map((item) => (
                      <li key={item.materialId}>
                        {item.name}: {item.planned} {item.unit} planejado(s),{" "}
                        {item.delivered} entregue(s), {item.returned} devolvido(s)
                      </li>
                    ))}
                  </ul>

                  {delivery.status === "planejada" && !delivery.remessaState && (
                    <form
                      className="stock-inline-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        void submitAction(
                          "delivery.cancel",
                          {
                            deliveryId: delivery.id,
                            reason: form.get("reason"),
                            expectedUpdatedAt: delivery.updatedAt,
                          },
                          "Entrega cancelada.",
                        );
                      }}
                    >
                      <StockInput
                        label="Motivo do cancelamento"
                        name="reason"
                        required
                      />
                      <DashboardButton
                        type="submit"
                        variant="secondary"
                        disabled={working}
                      >
                        Cancelar planejamento
                      </DashboardButton>
                    </form>
                  )}

                  {delivery.status === "realizada" &&
                    !data.simulated &&
                    delivery.returnDepositId &&
                    delivery.items.some(
                      (item) => item.delivered > item.returned,
                    ) && (
                      <form
                        className="stock-inline-form"
                        onSubmit={(event) =>
                          void returnDelivery(event, delivery)
                        }
                      >
                        <StockSelect
                          label="Material devolvido"
                          name="materialId"
                          required
                          options={delivery.items
                            .filter((item) => item.delivered > item.returned)
                            .map((item) => ({
                              value: item.materialId,
                              label: `${item.name} (${item.unit})`,
                            }))}
                        />
                        <StockInput
                          label="Quantidade devolvida"
                          name="quantity"
                          type="number"
                          min="0.001"
                          step="any"
                          required
                        />
                        <StockInput
                          label="Justificativa"
                          name="reason"
                          required
                        />
                        <DashboardButton type="submit" disabled={working}>
                          Registrar devolução
                        </DashboardButton>
                      </form>
                    )}
                </li>
              );
            })}
            {!data.deliveries.length && (
              <li className="stock-empty">Nenhuma entrega registrada.</li>
            )}
          </ul>
        </DashboardCard>
      ) : (
        <>
          {showForm && !data.simulated && (
            <DashboardCard labelledBy="stock-operations-heading">
              <DashboardSectionHeading
                id="stock-operations-heading"
                title="Operações de estoque"
              />
              <div className="stock-tabs" role="group" aria-label="Tipo de operação">
                {(
                  [
                    ["stock.entry", "Registrar entrada"],
                    ["stock.transfer", "Transferir estoque"],

                  ] as const
                ).map(([action, label]) => (
                  <DashboardButton
                    key={action}
                    type="button"
                    variant={stockAction === action ? "primary" : "secondary"}
                    onClick={() => setStockAction(action)}
                  >
                    {label}
                  </DashboardButton>
                ))}
              </div>

              <form className="stock-form" onSubmit={submitStockForm}>
                {stockAction === "material.create" ? (
                  <>
                    <StockInput label="Código" name="code" required />
                    <StockInput label="Material" name="name" required />
                    <StockInput
                      label="Unidade"
                      name="unit"
                      placeholder="un, kg, L..."
                      required
                    />
                    <label className="stock-checkbox">
                      <input type="checkbox" name="fractional" />
                      Permite quantidade fracionada
                    </label>
                  </>
                ) : (
                  <>
                    <StockSelect
                      label="Material"
                      name="materialId"
                      required
                      options={materials.map((material) => ({
                        value: material.id,
                        label: `${material.name} (${material.unit})`,
                      }))}
                    />
                    {stockAction === "stock.entry" ? (
                      <>
                        <StockSelect
                          label="Depósito de destino"
                          name="depositId"
                          required
                          options={data.deposits.map((deposit) => ({
                            value: deposit.id,
                            label: deposit.name,
                          }))}
                        />
                        <StockSelect
                          label="Fornecedor (opcional)"
                          name="supplierId"
                          options={[
                            { value: "", label: "Não informado" },
                            ...data.suppliers.map((supplier) => ({
                              value: supplier.id,
                              label: supplier.name,
                            })),
                          ]}
                        />
                      </>
                    ) : (
                      <>
                        <StockSelect
                          label="Depósito de origem"
                          name="originDepositId"
                          required
                          options={data.deposits.map((deposit) => ({
                            value: deposit.id,
                            label: deposit.name,
                          }))}
                        />
                        <StockSelect
                          label="Depósito de destino"
                          name="destinationDepositId"
                          required
                          options={data.deposits.map((deposit) => ({
                            value: deposit.id,
                            label: deposit.name,
                          }))}
                        />
                      </>
                    )}
                    <StockInput
                      label="Quantidade"
                      name="quantity"
                      type="number"
                      min="0.001"
                      step="any"
                      required
                    />
                    <StockInput
                      label="Justificativa"
                      name="reason"
                      required
                    />
                  </>
                )}
                <DashboardButton type="submit" disabled={working}>
                  {stockAction === "material.create"
                    ? "Cadastrar material"
                    : stockAction === "stock.entry"
                      ? "Registrar entrada"
                      : "Transferir"}
                </DashboardButton>
              </form>
            </DashboardCard>
          )}

          <DashboardCard labelledBy="stock-balance-heading">
            <DashboardSectionHeading
              id="stock-balance-heading"
              title="Saldo por depósito"
            />
            <div className="stock-table-wrap">
              <table className="stock-table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Código</th>
                    <th>Depósito</th>
                    <th>Saldo f?sico</th><th>Reservado</th><th>Dispon?vel</th>
                    <th>Unidade</th>
                  </tr>
                </thead>
                <tbody>
                  {data.materials.map((item) => (
                    <tr key={`${item.id}-${item.deposit_id}`}>
                      <td>{item.name}</td>
                      <td>{item.code}</td>
                      <td>{item.deposit}</td>
                      <td>{item.physical}</td><td>{item.reserved}</td><td>{item.balance}</td>
                      <td>{item.unit}</td>
                    </tr>
                  ))}
                  {!data.materials.length && (
                    <tr>
                      <td colSpan={7}>Nenhum saldo de estoque registrado.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </DashboardCard>
        </>
      )}
    </div>
  );
}
