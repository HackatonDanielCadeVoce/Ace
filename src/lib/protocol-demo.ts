import { demoProtocols } from "@/data/protocols-demo";
import { protocolFilterIds, type ProtocolListData, type ProtocolListQuery, type ProtocolDetail } from "./protocol-contracts";

export function listDemoProtocols(query: ProtocolListQuery): ProtocolListData {
  const counts = Object.fromEntries(protocolFilterIds.map(id => [id, demoProtocols.filter(p => id === "all" || p.category === id).length])) as ProtocolListData["counts"];
  const items = demoProtocols.filter(p => query.filter === "all" || p.category === query.filter).map(p => ({ ...p, deadlineUrgent: p.deadlineUrgent ?? false }));
  items.sort((a, b) => query.sort === "neighborhood" ? a.neighborhood.localeCompare(b.neighborhood, "pt-BR") : query.sort === "recent" ? b.receivedAt.localeCompare(a.receivedAt) : (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));
  return { counts, items, page: 1, pageSize: 20, total: items.length, totalPages: 1 };
}

export function getDemoProtocolDetail(number: string): ProtocolDetail | null {
  const p = demoProtocols.find(item => item.id === number);
  if (!p) return null;
  return {
    id: p.id, type: p.type, neighborhood: p.neighborhood, origin: p.origin,
    status: p.status, statusVariant: p.statusVariant, deadline: p.deadlineLabel,
    openedAt: new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(p.receivedAt)),
    agencies: p.agencies.split(", ").map((name, index) => ({ id: `demo-${index}`, name, status: "Demonstrativo" })),
    timeline: [],
  };
}
