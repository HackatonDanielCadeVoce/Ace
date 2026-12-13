import {
  involvedAgenciesDemo,
  suppliersDemo,
} from "@/data/deliveries-demo";

import { DashboardCard, DashboardSectionHeading, DashboardLink, StatusBadge } from "../ui";
import { DashboardButton } from "../ui";

function MaterialStockCard() {
  return (
    <DashboardCard className="delivery-overview-card material-stock-card" labelledBy="material-stock-title">
      <DashboardSectionHeading id="material-stock-title" title="Banco de materiais" />
      <p>Consulte os saldos e registre materiais, entradas e entregas na p?gina de estoque.</p>
      <DashboardLink href="/estoque" variant="secondary">Abrir estoque</DashboardLink>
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
