export const protocolFilterIds = [
  "all",
  "collapse",
  "housing",
  "tree",
  "fire",
  "other",
] as const;

export type ProtocolFilter = (typeof protocolFilterIds)[number];
export type ProtocolSort = "deadline" | "recent" | "neighborhood";

export interface ProtocolListQuery {
  filter: ProtocolFilter;
  page: number;
  sort: ProtocolSort;
}

export interface ProtocolListItem {
  agencies: string;
  deadline: string | null;
  deadlineUrgent: boolean;
  id: string;
  icon: "file" | "tree" | "house" | "fire";
  neighborhood: string;
  origin: string;
  receivedAt: string;
  status: string;
  statusVariant: "success" | "warning" | "info" | "attention" | "neutral";
  type: string;
}

export interface ProtocolListData {
  counts: Record<ProtocolFilter, number>;
  items: ProtocolListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ProtocolDetail {
  agencies: {
    id: string;
    name: string;
    status: string;
  }[];
  address?: string | null;
  deadline: string | null;
  description?: string | null;
  documents?: {
    id: string;
    number: string;
    version: number;
    issuedAt: string;
    fileId: string;
    fileName: string;
  }[];
  id: string;
  neighborhood: string;
  openedAt: string;
  origin: string;
  purpose?: string | null;
  requester?: string | null;
  status: string;
  statusVariant: ProtocolListItem["statusVariant"];
  timeline: {
    author: string;
    detail: string;
    id: string;
    state: "completed";
    title: string;
  }[];
  type: string;
}
