import type { dashboardDemo } from "@/data/dashboard-demo";

import { DashboardIcon } from "./icon";
import {
  DashboardCard,
  DashboardSectionHeading,
  DisabledLink,
  StatusBadge,
} from "./ui";

type Protocol = (typeof dashboardDemo.protocols)[number];

interface IndividualProtocolsPanelProps {
  protocols: readonly Protocol[];
}

export function IndividualProtocolsPanel({
  protocols,
}: IndividualProtocolsPanelProps) {
  return (
    <DashboardCard
      labelledBy="individual-protocols-title"
      className="individual-protocols-panel"
      id="protocolos-individuais"
    >
      <DashboardSectionHeading
        action={<DisabledLink>Ver os 38 protocolos</DisabledLink>}
        id="individual-protocols-title"
        title="Desastres individuais"
      />

      <ul className="protocol-list">
        {protocols.map((protocol) => (
          <li className="protocol-item" key={protocol.reference}>
            <DashboardIcon
              name={protocol.icon}
              size={22}
            />
            <div className="protocol-copy">
              <strong>{protocol.title}</strong>
              <p>
                <span>{protocol.reference}</span>
                <span> · {protocol.details}</span>
              </p>
            </div>
            <StatusBadge variant={protocol.tone}>
              {protocol.status}
            </StatusBadge>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
