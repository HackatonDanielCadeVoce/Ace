import "server-only";

import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";

import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";
import { authenticateLocal } from "@/lib/local-auth";

const saltLength = 16;
const keyLength = 64;
const usernamePattern = /^[a-z0-9._-]{3,64}$/;
const minimumPasswordLength = 10;
const maximumPasswordBytes = 128;
const scryptOptions = {
  N: 16_384,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};
const dummyPasswordHash = `scrypt$${"00".repeat(saltLength)}$${"00".repeat(keyLength)}`;

interface CredentialRow {
  identifier: string;
  name: string;
  password_hash: string;
}

export type CredentialRegistrationResult = "created" | "unavailable";

function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

function isValidPassword(value: string): boolean {
  return (
    value.length >= minimumPasswordLength &&
    Buffer.byteLength(value, "utf8") <= maximumPasswordBytes
  );
}

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, scryptOptions, (error, key) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(key);
    });
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(saltLength);
  const key = await deriveKey(password, salt);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

async function verifyPassword(
  password: string,
  encodedHash: string,
): Promise<boolean> {
  const match = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/i.exec(encodedHash);
  const salt = match ? Buffer.from(match[1], "hex") : Buffer.alloc(saltLength);
  const expected = match
    ? Buffer.from(match[2], "hex")
    : Buffer.alloc(keyLength);
  const actual = await deriveKey(password, salt);
  const matches = timingSafeEqual(actual, expected);

  return Boolean(match) && matches;
}

export async function registerLocalCredential(
  usernameValue: string,
  password: string,
): Promise<CredentialRegistrationResult> {
  const username = normalizeUsername(usernameValue);
  if (
    !usernamePattern.test(username) ||
    !isValidPassword(password)
  ) {
    return "unavailable";
  }

  const passwordHash = await hashPassword(password);

  return withTransaction(
    { reason: "Cadastro de operador de leitura" },
    async (client) => {
      const result = await client.query<{ usuario_id: string | null }>(
        `SELECT dc.registrar_operador_leitura($1, $2) AS usuario_id`,
        [username, passwordHash],
      );

      return result.rows[0]?.usuario_id ? "created" : "unavailable";
    },
  );
}

export async function authenticateLocalCredentials(
  usernameValue: string,
  password: string,
): Promise<{ subject: string; name: string } | null> {
  const username = normalizeUsername(usernameValue);
  if (
    !usernamePattern.test(username) ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > maximumPasswordBytes
  ) {
    return null;
  }

  if (process.env.AUTH_LOCAL_LOGIN === "true") {
    const local = await withReadOnlyTransaction({}, client => client.query(
      "SELECT 1 FROM dc.credencial_local WHERE login=$1", [username],
    ));
    if (local.rowCount) {
      const user = await authenticateLocal(username, password);
      return user ? { subject: user.id, name: user.name } : null;
    }
  }

  const result = await withReadOnlyTransaction({}, (client) =>
    client.query<CredentialRow>(
      `SELECT
         u.identificador_autenticacao AS identifier,
         u.nome_exibicao AS name,
         c.senha_hash AS password_hash
       FROM dc.credencial_senha c
       JOIN dc.usuario_interno u ON u.id = c.usuario_id
       JOIN dc.orgao o ON o.id = u.orgao_id AND o.ativo
       WHERE u.identificador_autenticacao = $1
         AND u.ativo`,
      [username],
    ),
  );

  const row = result.rows[0];
  const valid = await verifyPassword(
    password,
    row?.password_hash ?? dummyPasswordHash,
  );

  if (!row || !valid) return null;
  return { subject: row.identifier, name: row.name };
}
