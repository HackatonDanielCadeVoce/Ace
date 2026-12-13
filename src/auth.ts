import "server-only";

import NextAuth, { type Profile } from "next-auth";
import type { OIDCConfig } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import { authenticateLocal } from "@/lib/local-auth";

export const LOCAL_PROVIDER_ID = "nexus-local";
export const localLoginEnabled = process.env.AUTH_LOCAL_LOGIN === "true";

export const OIDC_PROVIDER_ID = "nexus-oidc";
export const DEMO_PROVIDER_ID = "nexus-demo";
export const DEMO_OPERATOR_SUBJECT = "nexus-demo|local-simulation";

export const demoLoginEnabled =
  process.env.NODE_ENV !== "production" &&
  process.env.AUTH_DEMO_LOGIN === "true";

const issuer = process.env.AUTH_OIDC_ISSUER?.trim();
const clientId = process.env.AUTH_OIDC_CLIENT_ID?.trim();
const clientSecret = process.env.AUTH_OIDC_CLIENT_SECRET?.trim();

export const missingOidcVariables = [
  !issuer && "AUTH_OIDC_ISSUER",
  !clientId && "AUTH_OIDC_CLIENT_ID",
  !clientSecret && "AUTH_OIDC_CLIENT_SECRET",
].filter((value): value is string => Boolean(value));

export const oidcConfigured = missingOidcVariables.length === 0;

function createOidcProvider(): OIDCConfig<Profile> | null {
  if (!oidcConfigured || !issuer || !clientId || !clientSecret) {
    return null;
  }

  const issuerUrl = new URL(issuer);
  const isLoopback =
    issuerUrl.hostname === "localhost" ||
    issuerUrl.hostname === "127.0.0.1" ||
    issuerUrl.hostname === "[::1]";

  if (
    (issuerUrl.protocol !== "https:" &&
      !(process.env.NODE_ENV !== "production" &&
        issuerUrl.protocol === "http:" &&
        isLoopback)) ||
    issuerUrl.username ||
    issuerUrl.password ||
    issuerUrl.search ||
    issuerUrl.hash
  ) {
    throw new Error(
      "AUTH_OIDC_ISSUER must be an HTTPS issuer URL; HTTP is allowed only for loopback development.",
    );
  }

  return {
    id: OIDC_PROVIDER_ID,
    name: "Identidade institucional",
    type: "oidc",
    issuer: issuerUrl.toString(),
    clientId,
    clientSecret,
    checks: ["pkce", "state", "nonce"],
    profile(profile) {
      if (typeof profile.sub !== "string" || !profile.sub) {
        throw new Error("O provedor OIDC não retornou o claim obrigatório sub.");
      }

      return {
        id: `${issuerUrl.toString()}|${profile.sub}`,
        name: "Operador autenticado",
        email: null,
        image: null,
      };
    },
  };
}

const provider = demoLoginEnabled ? null : createOidcProvider();

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    ...(localLoginEnabled && !demoLoginEnabled ? [Credentials({
      id: LOCAL_PROVIDER_ID,
      name: "Usuário e senha",
      credentials: { login: { type: "text" }, password: { type: "password" } },
      authorize(credentials) { return authenticateLocal(credentials.login, credentials.password); },
    })] : []),
    ...(provider ? [provider] : []),
    ...(demoLoginEnabled
      ? [
          Credentials({
            id: DEMO_PROVIDER_ID,
            name: "Simulação local",
            credentials: {},
            authorize() {
              return {
                id: DEMO_OPERATOR_SUBJECT,
                name: "Operador de demonstração",
              };
            },
          }),
        ]
      : []),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
    updateAge: 15 * 60,
  },
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) {
        token.subject = user.id;
      }

      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.subject === "string") {
        session.user.subject = token.subject;
      }

      return session;
    },
  },
});
