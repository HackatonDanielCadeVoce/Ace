import "server-only";

import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { getOperatorContext, type Operator } from "@/lib/operator-auth";

export class InternalHttpError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 422,
  ) {
    super(message);
    this.name = "InternalHttpError";
  }
}

export async function runInternalJsonMutation<T>(
  request: Request,
  options: {
    errorLogLabel: string;
    fallbackErrorMessage: string;
    successStatus?: number;
    resolveStatus?: (data: T) => number;
  },
  handler: (operator: Operator, body: unknown) => Promise<T>,
): Promise<Response> {
  const headers = privateNoStoreHeaders();
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return Response.json(
      { error: "Autenticação necessária." },
      { status: context.kind === "unauthenticated" ? 401 : 403, headers },
    );
  }
  if (!isSameOriginRequest(request)) {
    return Response.json(
      { error: "Origem da solicitação não autorizada." },
      { status: 403, headers },
    );
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json(
      { error: "Envie os dados no formato JSON." },
      { status: 415, headers },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corpo JSON inválido." }, { status: 400, headers });
  }

  try {
    const data = await handler(context.operator, body);
    const status = options.resolveStatus
      ? options.resolveStatus(data)
      : (options.successStatus ?? 200);
    return Response.json(data, { status, headers });
  } catch (error) {
    if (
      error instanceof InternalHttpError ||
      (typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof (error as { status: unknown }).status === "number" &&
        error instanceof Error)
    ) {
      return Response.json(
        { error: error.message },
        { status: (error as { status: number }).status, headers },
      );
    }
    console.error(
      options.errorLogLabel,
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: options.fallbackErrorMessage },
      { status: 500, headers },
    );
  }
}
