import "server-only";

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authenticateLocalCredentials } from "@/lib/local-credentials";

export const CREDENTIALS_PROVIDER_ID = "nexus-credentials";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      id: CREDENTIALS_PROVIDER_ID,
      name: "Usuário e senha",
      credentials: {
        username: { label: "Usuário", type: "text" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        const username =
          typeof credentials.username === "string" ? credentials.username : "";
        const password =
          typeof credentials.password === "string" ? credentials.password : "";
        const user = await authenticateLocalCredentials(username, password);

        return user
          ? {
              id: user.subject,
              name: user.name,
            }
          : null;
      },
    }),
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
    jwt({ token, user, account }) {
      if (account?.provider === CREDENTIALS_PROVIDER_ID && user?.id) {
        token.subject = user.id;
        token.credentialAuth = true;
      } else if (token.credentialAuth !== true) {
        delete token.subject;
      }

      return token;
    },
    session({ session, token }) {
      if (
        session.user &&
        token.credentialAuth === true &&
        typeof token.subject === "string"
      ) {
        session.user.subject = token.subject;
      } else if (session.user) {
        delete session.user.subject;
      }

      return session;
    },
  },
});
