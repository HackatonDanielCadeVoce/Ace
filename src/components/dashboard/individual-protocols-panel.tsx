import Link from "next/link";
import type { DashboardProtocolItem } from "@/lib/dashboard-summary";

import { DashboardIcon } from "./icon";
import {
  DashboardCard,
  DashboardSectionHeading,
  StatusBadge,
} from "./ui";

interface IndividualProtocolsPanelProps {
  protocols: readonly DashboardProtocolItem[];
  totalOpenCount: number;
}

export function IndividualProtocolsPanel({
  protocols,
  totalOpenCount,
}: IndividualProtocolsPanelProps) {
  return (
    <DashboardCard
      labelledBy="individual-protocols-title"
      className="individual-protocols-panel"
      id="protocolos-individuais"
    >
      <DashboardSectionHeading
        action={
          <Link className="dashboard-disabled-link" href="/protocolos-laudos">
            {totalOpenCount > 0
              ? `Ver os ${totalOpenCount} protocolos`
              : "Abrir protocolos"}
          </Link>
        }
        id="individual-protocols-title"
        title="Desastres individuais"
      />

      {protocols.length === 0 ? (
        <p className="muted-text">Nenhum protocolo individual em aberto no momento.</p>
      ) : (
        <ul className="protocol-list">
          {protocols.map((protocol) => (
            <li className="protocol-item" key={protocol.reference}>
              <DashboardIcon name={protocol.icon} size={22} />
              <div className="protocol-copy">
                <Link
                  className="protocol-copy-link"
                  href={`/protocolos-laudos/${encodeURIComponent(protocol.reference)}`}
                >
                  <strong>{protocol.title}</strong>
                </Link>
                <p>
                  <span>{protocol.reference}</span>
                  <span> · {protocol.details}</span>
                </p>
              </div>
              <StatusBadge variant={protocol.tone}>{protocol.status}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
