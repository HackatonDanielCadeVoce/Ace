import "server-only";
import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getPostgresPool } from "./db";

const derive = promisify(scrypt);
export async function authenticateLocal(login: unknown, password: unknown) {
  if (typeof login !== "string" || typeof password !== "string" || login.length > 80 || password.length > 1024) return null;
  const client = await getPostgresPool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(`SELECT c.*,u.identificador_autenticacao AS subject,u.nome_exibicao AS name FROM dc.credencial_local c JOIN dc.usuario_interno u ON u.id=c.usuario_id JOIN dc.orgao o ON o.id=u.orgao_id WHERE c.login=$1 AND u.ativo AND o.ativo FOR UPDATE OF c`, [login.trim().toLowerCase()]);
    const row = result.rows[0];
    if (row?.bloqueado_ate && new Date(row.bloqueado_ate).getTime() > Date.now()) { await client.query("COMMIT"); return null; }
    const [algorithm, salt, hash] = String(row?.senha_hash ?? "").split("$");
    const key = await derive(password, salt || "missing-local-user", 64) as Buffer;
    const expected = Buffer.from(hash || "", "hex");
    const valid = !!row && algorithm === "scrypt" && expected.length === key.length && timingSafeEqual(key, expected);
    if (row) {
      if (valid) await client.query("UPDATE dc.credencial_local SET tentativas=0,bloqueado_ate=NULL WHERE usuario_id=$1", [row.usuario_id]);
      else await client.query(`UPDATE dc.credencial_local SET tentativas=CASE WHEN bloqueado_ate IS NOT NULL AND bloqueado_ate<=now() THEN 1 ELSE tentativas+1 END,bloqueado_ate=CASE WHEN (CASE WHEN bloqueado_ate IS NOT NULL AND bloqueado_ate<=now() THEN 1 ELSE tentativas+1 END)>=5 THEN now()+interval '15 minutes' ELSE NULL END WHERE usuario_id=$1`, [row.usuario_id]);
    }
    await client.query("COMMIT");
    return valid ? { id: row.subject as string, name: row.name as string } : null;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
