import { privateNoStoreHeaders } from "@/lib/internal-api";
import { InternalHttpError, runInternalJsonMutation } from "@/lib/internal-post";
import { canAccessArea, getOperatorContext } from "@/lib/operator-auth";
import {
  checkInFamilyToShelter,
  checkOutFamilyFromShelter,
  checkOutPersonFromShelter,
  closeShelterOperation,
  listSheltersOperations,
  openShelterOperation,
  updateShelterCapacity,
} from "@/lib/shelter-operations";

export async function GET() {
  const headers = privateNoStoreHeaders();
  const context = await getOperatorContext();

  if (context.kind !== "operator") {
    return Response.json(
      { error: "Autenticação necessária." },
      { status: context.kind === "unauthenticated" ? 401 : 403, headers },
    );
  }
  if (!canAccessArea(context.operator, "shelters")) {
    return Response.json(
      { error: "Permissão insuficiente para consultar abrigos." },
      { status: 403, headers },
    );
  }

  try {
    const data = await listSheltersOperations(context.operator);
    return Response.json(data, { headers });
  } catch (error) {
    console.error(
      "Erro ao listar operações de abrigo:",
      error instanceof Error ? error.message : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível carregar as operações de abrigos." },
      { status: 500, headers },
    );
  }
}

export async function POST(request: Request) {
  return runInternalJsonMutation(
    request,
    {
      errorLogLabel: "Erro na operação de abrigo:",
      fallbackErrorMessage: "Não foi possível concluir a operação no abrigo.",
      resolveStatus: () => 200,
    },
    async (operator, body) => {
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new InternalHttpError("Corpo de requisição inválido.", 400);
      }
      const action = (body as { action?: unknown }).action;

      switch (action) {
        case "open_operation":
          return openShelterOperation(operator, body);
        case "update_capacity":
          return updateShelterCapacity(operator, body);
        case "close_operation":
          return closeShelterOperation(operator, body);
        case "checkin_family":
          return checkInFamilyToShelter(operator, body);
        case "checkout_family":
          return checkOutFamilyFromShelter(operator, body);
        case "checkout_person":
          return checkOutPersonFromShelter(operator, body);
        default:
          throw new InternalHttpError(
            "Ação de abrigo não reconhecida.",
            400,
          );
      }
    },
  );
}
