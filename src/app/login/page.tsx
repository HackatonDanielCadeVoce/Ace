import { redirect } from "next/navigation";
import { AuthError } from "next-auth";

import {
  auth,
  LOCAL_PROVIDER_ID,
  localLoginEnabled,
  DEMO_PROVIDER_ID,
  demoLoginEnabled,
  OIDC_PROVIDER_ID,
  oidcConfigured,
  missingOidcVariables,
  signIn,
  signOut,
} from "@/auth";
import { canAccessArea, getOperatorContext } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
  }>;
}

function safeReturnPath(value: string | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/";
  }

  const parsed = new URL(value, "http://nexus.local");
  return parsed.origin === "http://nexus.local"
    ? `${parsed.pathname}${parsed.search}${parsed.hash}`
    : "/";
}

const errorMessages: Record<string, string> = {
  CredentialsSignin: "Usuário ou senha inválidos. Após cinco falhas, aguarde 15 minutos.",
  "not-linked":
    "A conta autenticada ainda não está vinculada a um usuário interno ativo.",
  forbidden: "Seu usuário interno não possui permissão para acessar esta área.",
  Configuration: "A autenticação institucional não está configurada corretamente.",
  AccessDenied: "O provedor de identidade não autorizou este acesso.",
  OAuthCallbackError: "Não foi possível concluir o retorno do provedor de identidade.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [{ callbackUrl, error }, context] = await Promise.all([
    searchParams,
    getOperatorContext(),
  ]);
  const returnTo = safeReturnPath(callbackUrl);
  const session = await auth();

  if (
    context.kind === "operator" &&
    canAccessArea(context.operator, "dashboard") &&
    !error
  ) {
    redirect(returnTo);
  }

  async function beginSignIn() {
    "use server";

    if (!oidcConfigured) {
      redirect("/login?error=Configuration");
    }

    await signIn(OIDC_PROVIDER_ID, { redirectTo: returnTo });
  }

  async function beginDemoSignIn() {
    "use server";

    if (!demoLoginEnabled) {
      redirect("/login?error=Configuration");
    }

    await signIn(DEMO_PROVIDER_ID, { redirectTo: returnTo });
  }

  async function endSession() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  async function beginLocalSignIn(form: FormData) {
    "use server";
    if (!localLoginEnabled || demoLoginEnabled) redirect("/login?error=Configuration");
    try {
      await signIn(LOCAL_PROVIDER_ID, { login: form.get("login"), password: form.get("password"), redirectTo: returnTo });
    } catch (err) {
      if (err instanceof AuthError) redirect("/login?error=CredentialsSignin");
      throw err;
    }
  }

  const statusMessage =
    context.kind === "unlinked"
      ? errorMessages["not-linked"]
      : context.kind === "operator" && !canAccessArea(context.operator, "dashboard")
        ? errorMessages.forbidden
        : error
          ? errorMessages[error] ?? "Não foi possível concluir a autenticação."
          : null;

  return (
    <main className="auth-page">
      <section aria-labelledby="auth-title" className="auth-panel">
        <p className="auth-brand">NEXUS · Defesa Civil de Pelotas</p>
        <h1 id="auth-title">Acesso interno</h1>
        <p>
          {demoLoginEnabled
            ? "Acesse o ambiente de demonstração local."
            : localLoginEnabled ? "Entre com seu usuário e senha." : "Entre com a identidade institucional autorizada."}
        </p>

        {statusMessage && (
          <p className="auth-message" role="alert">
            {statusMessage}
          </p>
        )}

        {demoLoginEnabled ? (
          <>
            <div className="auth-setup-notice auth-simulation-notice" role="status">
              <strong>Modo de simulação temporário</strong>
              <span>
                Esta sessão é fictícia, não verifica identidade institucional e
                só está disponível fora de produção.
              </span>
            </div>
            <form action={beginDemoSignIn}>
              <button className="dashboard-button" type="submit">
                Entrar na simulação
              </button>
            </form>
          </>
        ) : localLoginEnabled && !session ? (
          <form action={beginLocalSignIn} style={{ display: "grid", gap: 16 }}>
            <label className="form-field">Usuário<input className="form-control" name="login" autoComplete="username" maxLength={80} required /></label>
            <label className="form-field">Senha<input className="form-control" name="password" type="password" autoComplete="current-password" maxLength={1024} required /></label>
            <button className="dashboard-button" type="submit">Entrar</button>
          </form>
        ) : !oidcConfigured && !localLoginEnabled ? (
          <div className="auth-setup-notice" role="status">
            <strong>Provedor OIDC não configurado.</strong>
            <span>
              Defina no ambiente do servidor: {missingOidcVariables.join(", ")}.
              Segredos não devem ser enviados pelo navegador ou incluídos no repositório.
            </span>
          </div>
        ) : session ? (
          <form action={endSession}>
            <button className="dashboard-button dashboard-button-secondary" type="submit">
              Encerrar sessão
            </button>
          </form>
        ) : (
          <form action={beginSignIn}>
            <button className="dashboard-button" type="submit">
              Entrar com identidade institucional
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
