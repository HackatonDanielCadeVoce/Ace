import Link from "next/link";
import { redirect } from "next/navigation";

import { registerLocalCredential } from "@/lib/local-credentials";

export const dynamic = "force-dynamic";

interface RegistrationPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function RegistrationPage({
  searchParams,
}: RegistrationPageProps) {
  const { error } = await searchParams;

  async function registerAccount(formData: FormData) {
    "use server";

    const username = formData.get("username");
    const password = formData.get("password");
    if (typeof username !== "string" || typeof password !== "string") {
      redirect("/cadastro?error=registration");
    }

    const result = await registerLocalCredential(username, password);
    redirect(
      result === "created"
        ? "/login?registered=1"
        : "/cadastro?error=registration",
    );
  }

  return (
    <main className="auth-page">
      <section aria-labelledby="registration-title" className="auth-panel">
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
        <h1 id="registration-title">Criar senha</h1>
        <p>
          O cadastro cria um operador na organização de testes com acesso somente
          de leitura às telas permitidas.
        </p>

        {error && (
          <p className="auth-message" role="alert">
            Não foi possível concluir o cadastro. Confira os dados e verifique se
            o usuário já está cadastrado.
          </p>
        )}

        <form action={registerAccount}>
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
            <span>Senha (mínimo 10 caracteres)</span>
            <input
              autoComplete="new-password"
              maxLength={128}
              minLength={10}
              name="password"
              required
              type="password"
            />
          </label>
          <button className="dashboard-button" type="submit">
            Cadastrar
          </button>
        </form>

        <p className="auth-links">
          Já tem senha? <Link href="/login">Voltar ao login</Link>
        </p>
      </section>
    </main>
  );
}
