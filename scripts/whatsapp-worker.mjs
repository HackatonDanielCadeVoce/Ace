// Adaptador para o chatbot existente. Execute em processo separado do servidor web.
import { createHash, createDecipheriv } from "node:crypto";
import { Pool } from "pg";
const { DATABASE_URL, AUTH_SECRET, WHATSAPP_DISPATCH_URL, WHATSAPP_DISPATCH_TOKEN } = process.env;
if (!DATABASE_URL || !AUTH_SECRET || !WHATSAPP_DISPATCH_URL || !WHATSAPP_DISPATCH_TOKEN) {
  throw new Error("Configure DATABASE_URL, AUTH_SECRET, WHATSAPP_DISPATCH_URL e WHATSAPP_DISPATCH_TOKEN no backend.");
}
const endpoint = new URL(WHATSAPP_DISPATCH_URL);
if (endpoint.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(endpoint.hostname)) throw new Error("O conector WhatsApp exige HTTPS.");
const pool = new Pool({ connectionString: DATABASE_URL, max: 1 });
let stopping = false;
process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });
function decrypt(value) {
  const [iv, tag, body] = value.split(".").map(v => Buffer.from(v, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", createHash("sha256").update(AUTH_SECRET).digest(), iv);
  decipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([decipher.update(body), decipher.final()]).toString());
}
async function dispatchOne() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const row = (await client.query(`SELECT n.* FROM dc.notificacao_whatsapp n JOIN dc.remessa_evento e ON e.id=n.evento_id
      WHERE n.enviada_em IS NULL AND n.proxima_em<=now() AND NOT EXISTS(
        SELECT 1 FROM dc.notificacao_whatsapp prior JOIN dc.remessa_evento pe ON pe.id=prior.evento_id
        WHERE pe.remessa_id=e.remessa_id AND prior.destinatario=n.destinatario AND prior.enviada_em IS NULL AND pe.criado_em<e.criado_em)
      ORDER BY e.criado_em,n.id FOR UPDATE OF n SKIP LOCKED LIMIT 1`)).rows[0];
    if (!row) { await client.query("COMMIT"); return false; }
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${WHATSAPP_DISPATCH_TOKEN}`, "Content-Type": "application/json", "Idempotency-Key": row.id }, body: JSON.stringify({ id: row.id, ...decrypt(row.conteudo_cifrado) }), signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await client.query("UPDATE dc.notificacao_whatsapp SET enviada_em=now(),tentativas=tentativas+1,erro=NULL WHERE id=$1", [row.id]);
    } catch (error) {
      await client.query("UPDATE dc.notificacao_whatsapp SET tentativas=tentativas+1,proxima_em=now()+make_interval(secs=>LEAST(3600,30*power(2,LEAST(tentativas,7)))::int),erro=$2 WHERE id=$1", [row.id, error instanceof Error && /^HTTP \d+$/.test(error.message) ? error.message : "Falha de conexão ou configuração"]);
    }
    await client.query("COMMIT");
    return true;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
try {
  do {
    try { if (!await dispatchOne() && !process.argv.includes("--once")) await new Promise(resolve => setTimeout(resolve, 3000)); }
    catch { console.error("Falha ao processar fila do WhatsApp; nova tentativa em 3 segundos."); if (!process.argv.includes("--once")) await new Promise(resolve => setTimeout(resolve, 3000)); }
  } while (!stopping && !process.argv.includes("--once"));
} finally { await pool.end(); }
