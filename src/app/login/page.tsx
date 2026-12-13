import Link from "next/link";
import { redirect } from "next/navigation";

import {
  auth,
  CREDENTIALS_PROVIDER_ID,
  signIn,
  signOut,
} from "@/auth";
import { canAccessArea, getOperatorContext } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
    registered?: string;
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
  CredentialsSignin: "Usuário ou senha inválidos.",
  Configuration: "A autenticação não está configurada corretamente.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [{ callbackUrl, error, registered }, context] = await Promise.all([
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

  async function beginSignIn(formData: FormData) {
    "use server";

    const username = formData.get("username");
    const password = formData.get("password");
    if (typeof username !== "string" || typeof password !== "string") {
      redirect("/login?error=CredentialsSignin");
    }

    await signIn(CREDENTIALS_PROVIDER_ID, {
      username,
      password,
      redirectTo: returnTo,
    });
  }

  async function endSession() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  const statusMessage =
    context.kind === "unlinked"
      ? "Esta conta não está vinculada a um operador interno ativo."
      : context.kind === "operator" && !canAccessArea(context.operator, "dashboard")
        ? "Seu usuário interno não possui permissão para acessar esta área."
        : error
          ? errorMessages[error] ?? "Não foi possível concluir a autenticação."
          : null;

  return (
    <main className="auth-page">
      <section aria-labelledby="auth-title" className="auth-panel">
        <div className="auth-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Minuano"
            className="minuano-auth-logo"
            height={32}
            src="/identity/minuano-logo.svg"
            width={158}
          />
          <span>Defesa Civil de Pelotas</span>
        </div>
        <h1 id="auth-title">Acesso interno</h1>
        <p>Entre com seu usuário e senha cadastrados.</p>

        {registered === "1" && (
          <p className="auth-success" role="status">
            Cadastro concluído. Entre com seu usuário e senha.
          </p>
        )}

        {statusMessage && (
          <p className="auth-message" role="alert">
            {statusMessage}
          </p>
        )}

        {session ? (
          <form action={endSession}>
            <button className="dashboard-button dashboard-button-secondary" type="submit">
              Encerrar sessão
            </button>
          </form>
        ) : (
          <form action={beginSignIn}>
            <label className="auth-field">
              <span>Usuário</span>
              <input
                autoComplete="username"
                maxLength={64}
                minLength={3}
                name="username"
                required
              />
            </label>
            <label className="auth-field">
              <span>Senha</span>
              <input
                autoComplete="current-password"
                maxLength={128}
                name="password"
                required
                type="password"
              />
            </label>
            <button className="dashboard-button" type="submit">
              Entrar
            </button>
          </form>
        )}

        <p className="auth-links">
          Ainda não tem senha? <Link href="/cadastro">Cadastre-se</Link>
        </p>
      </section>
    </main>
  );
}
