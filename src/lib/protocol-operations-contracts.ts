export interface ProtocolOperationsData {
  status: string;
  responsibleId: string | null;
  updatedAt: string;
  tasks: {
    id: string;
    status: string;
    updatedAt: string;
    dueAt: string | null;
    assignee: string | null;
  }[];
  forwards: {
    id: string;
    status: string;
    updatedAt: string;
    dueAt: string | null;
    organization: string;
  }[];
  inspections: {
    id: string;
    status: string;
    updatedAt: string;
    scheduledAt: string | null;
    performedAt: string | null;
    team: string | null;
  }[];
  requests: {
    id: string;
    status: string;
    propertyId: string;
    purpose: string;
    decisionReason: string | null;
    updatedAt: string;
  }[];
  documents: {
    id: string;
    number: string;
    version: number;
    issuedAt: string;
    updatedAt: string;
    inspectionId: string | null;
    fileId: string;
  }[];
  files: {
    id: string;
    name: string;
    status: string;
    receivedAt: string;
    inspectionId: string;
  }[];
  options: {
    users: { id: string; name: string }[];
    teams: { id: string; name: string }[];
    organizations: { id: string; name: string }[];
    properties: { id: string; neighborhood: string }[];
  };
}
