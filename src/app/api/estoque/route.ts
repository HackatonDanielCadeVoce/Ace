import { readStock, writeStock } from "@/lib/stock-api";
export const dynamic = "force-dynamic";
export const GET = readStock;
export async function POST(request: Request) { return writeStock(request, ["material", "entrada"]); }
