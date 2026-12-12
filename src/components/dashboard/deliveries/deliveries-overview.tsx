import {
  involvedAgenciesDemo,
  materialStockDemo,
  suppliersDemo,
} from "@/data/deliveries-demo";

import { DashboardCard, DashboardSectionHeading, DisabledLink, ProgressBar, StatusBadge } from "../ui";
import { DashboardButton } from "../ui";

const numberFormatter = new Intl.NumberFormat("pt-BR");

function MaterialStockCard() {
  return (
    <DashboardCard
      className="delivery-overview-card material-stock-card"
      labelledBy="material-stock-title"
    >
      <DashboardSectionHeading
        action={<DisabledLink title="O estoque completo depende da integração.">Ver tudo</DisabledLink>}
        id="material-stock-title"
        title="Banco de materiais"
      />
      <ul className="material-stock-list">
        {materialStockDemo.map((material) => {
          const shortage = Math.max(material.ordered - material.stock, 0);

          return (
            <li key={material.id}>
              <div className="material-stock-summary">
                <strong>{material.label}</strong>
                <span>
                  {numberFormatter.format(material.stock)} em estoque ·{" "}
                  {numberFormatter.format(material.ordered)} pedidos
                </span>
              </div>
              <ProgressBar
                className={shortage > 0 ? "resource-stock-shortage" : ""}
                label={material.label}
                max={material.ordered}
                value={Math.min(material.stock, material.ordered)}
              />
              <p className={shortage > 0 ? "resource-shortage" : "resource-sufficient"}>
                {shortage > 0
                  ? `Repor: faltam ${numberFormatter.format(shortage)}`
                  : "Suficiente"}
              </p>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}

function InvolvedAgenciesCard() {
  return (
    <DashboardCard
      className="delivery-overview-card"
      labelledBy="involved-agencies-title"
    >
      <DashboardSectionHeading
        id="involved-agencies-title"
        title="Órgãos envolvidos"
      />
      <ul className="delivery-summary-list">
        {involvedAgenciesDemo.map((agency) => (
          <li key={agency.id}>
            <div>
              <strong>{agency.name}</strong>
              <span>{agency.details}</span>
            </div>
            <StatusBadge variant={agency.variant}>{agency.status}</StatusBadge>
          </li>
        ))}
      </ul>
      <p className="delivery-protocol-note">
        Protocolo de entrega: conferir o CadÚnico, fotografar a entrega e colher
        a confirmação do receptor.
      </p>
    </DashboardCard>
  );
}

function SuppliersCard() {
  return (
    <DashboardCard
      className="delivery-overview-card"
      labelledBy="suppliers-title"
    >
      <DashboardSectionHeading id="suppliers-title" title="Fornecedores" />
      <ul className="delivery-summary-list supplier-summary-list">
        {suppliersDemo.map((supplier) => (
          <li key={supplier.id}>
            <div>
              <strong>{supplier.name}</strong>
              <span>{supplier.details}</span>
            </div>
            <StatusBadge variant={supplier.variant}>{supplier.status}</StatusBadge>
          </li>
        ))}
      </ul>
      <DashboardButton
        className="supplier-register-button"
        disabled
        title="O cadastro de fornecedores será habilitado após a integração."
        variant="secondary"
      >
        <span aria-hidden="true">+</span>
        Cadastrar fornecedor
      </DashboardButton>
    </DashboardCard>
  );
}

export function DeliveriesOverview() {
  return (
    <div className="deliveries-overview">
      <MaterialStockCard />
      <InvolvedAgenciesCard />
      <SuppliersCard />
    </div>
  );
}
