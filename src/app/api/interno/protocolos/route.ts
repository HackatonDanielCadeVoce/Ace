import { canReadProtocols, getOperatorContext } from "@/lib/operator-auth";
import { listProtocols, parseProtocolListQuery } from "@/lib/protocols";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const context = await getOperatorContext();

  if (context.kind !== "operator") {
    return Response.json(
      { error: "Autenticação necessária." },
      {
        status: context.kind === "unauthenticated" ? 401 : 403,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }

  if (!canReadProtocols(context.operator)) {
    return Response.json(
      { error: "Acesso não autorizado." },
      {
        status: 403,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }

  const searchParams = new URL(request.url).searchParams;
  const query = parseProtocolListQuery({
    filter: searchParams.getAll("filter"),
    sort: searchParams.getAll("sort"),
    page: searchParams.getAll("page"),
  });
  const data = await listProtocols(context.operator, query);

  return Response.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
