import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { Pool } from "pg";

// Recebe a senha pela entrada padrão para não gravá-la no código ou argumentos.
const login = (process.argv[2] || "admin").trim().toLowerCase();
let input = "";
for await (const chunk of process.stdin) input += chunk;
const password = input.replace(/\r?\n$/, "");
if (!/^[a-z0-9._-]{1,80}$/.test(login) || !password || password.length > 1024) {
  throw new Error("Informe um login válido e a senha pela entrada padrão.");
}
if (!process.env.DATABASE_URL) throw new Error("Configure DATABASE_URL no backend.");
const salt = randomBytes(24).toString("hex");
const key = await promisify(scryptCallback)(password, salt, 64);
const hash = `scrypt$${salt}$${key.toString("hex")}`;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('nexus-create-admin'))");
  let organization = (await client.query("SELECT id FROM dc.orgao WHERE nome=$1 AND ativo ORDER BY criado_em LIMIT 1", ["Defesa Civil de Pelotas"])).rows[0];
  if (!organization) organization = (await client.query("INSERT INTO dc.orgao(nome,sigla,tipo) VALUES($1,'DC','municipal') RETURNING id", ["Defesa Civil de Pelotas"])).rows[0];
  const user = (await client.query(`INSERT INTO dc.usuario_interno(orgao_id,identificador_autenticacao,nome_exibicao)
    VALUES($1,$2,'Administrador') ON CONFLICT(identificador_autenticacao)
    DO UPDATE SET ativo=true RETURNING id`, [organization.id, `local:${login}`])).rows[0];
  const profile = (await client.query(`INSERT INTO dc.perfil_acesso(codigo,nome)
    VALUES('administrador_sistema','Administrador do sistema') ON CONFLICT(codigo)
    DO UPDATE SET ativo=true RETURNING id`)).rows[0];
  await client.query(`INSERT INTO dc.perfil_permissao(perfil_id,permissao_id)
    SELECT $1,id FROM dc.permissao ON CONFLICT(perfil_id,permissao_id) DO NOTHING`, [profile.id]);
  await client.query("INSERT INTO dc.usuario_perfil(usuario_id,perfil_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [user.id, profile.id]);
  await client.query(`INSERT INTO dc.credencial_local(usuario_id,login,senha_hash) VALUES($1,$2,$3)
    ON CONFLICT(usuario_id) DO UPDATE SET senha_hash=EXCLUDED.senha_hash,tentativas=0,bloqueado_ate=NULL,atualizado_em=clock_timestamp()`, [user.id, login, hash]);
  await client.query("COMMIT");
  console.log(`Administrador ${login} configurado no banco de dados.`);
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
