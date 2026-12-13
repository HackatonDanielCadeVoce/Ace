import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, realpath, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";

export type NivelAlertaMobile = "informativo" | "atencao" | "severo" | "extremo";
export type EtapaPedidoMobile = "recebido" | "em_analise" | "vistoria" | "laudo_emitido" | "concluido";

export interface AlertaPublicoDto {
  id: string;
  nivel: NivelAlertaMobile;
  fonte: string;
  titulo: string;
  resumo: string;
  quando: string;
  onde: string;
  impacto: string;
  acoes: string[];
  emitidoEm: string;
  atualizadoEm: string;
  validoAte: string;
  proximaAtualizacao: string;
  textoOficial: string;
}

export interface AbrigoPublicoDto {
  id: string;
  nome: string;
  nomeCurto: string;
  endereco: string;
  bairro: string;
  lat: number;
  lng: number;
  capacidade: number;
  ocupadas: number;
  ocupacaoAtualizadaEm: string;
  aberto: boolean;
  aceitaAnimais: boolean;
  recursos: string;
}

export interface DadosMapaPublicoDto {
  atualizadoEm: string;
  alagamento: {
    id: string;
    nome: string;
    risco: "alto" | "medio";
    contorno: [number, number][];
  }[];
  ventos: {
    titulo: string;
    descricao: string;
    rotulo: string;
    posicaoRotulo: [number, number];
    contorno: [number, number][];
  };
}

export interface EntradaLaudoPublico {
  chaveEnvio?: string;
  situacao: string;
  endereco: {
    cep?: string;
    logradouro: string;
    bairro?: string;
    cidade?: string;
    uf?: string;
    lat?: number;
    lng?: number;
    precisaoMetros?: number;
  };
  responsavel: {
    nome: string;
    cpf: string;
    telefone: string;
  };
  fotos?: {
    nome?: string;
    dataUrl?: string;
  }[];
}

const MAX_LAUDO_FOTOS = 3;
const MAX_FOTO_BYTES = 2 * 1024 * 1024;

interface FotoValidada {
  nomeOriginal: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
  bytes: Buffer;
  hash: string;
}

function detectImageMime(bytes: Buffer): {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
} | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: "png" };
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", ext: "webp" };
  }
  return null;
}

function sanitizarNomeFoto(nome: string | undefined, fallback: string): string {
  const base = (nome ?? "")
    .replaceAll("\\", "/")
    .split("/")
    .at(-1)
    ?.replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 120);
  return base || fallback;
}

function validarFotosLaudo(
  fotosRaw: EntradaLaudoPublico["fotos"],
): FotoValidada[] {
  if (fotosRaw === undefined) return [];
  if (!Array.isArray(fotosRaw)) {
    throw new ValidacaoLaudoError("Lista de fotos inválida.");
  }
  if (fotosRaw.length > MAX_LAUDO_FOTOS) {
    throw new ValidacaoLaudoError("Envie no máximo 3 fotos por pedido.");
  }

  const validadas: FotoValidada[] = [];
  for (let i = 0; i < fotosRaw.length; i++) {
    const item = fotosRaw[i];
    if (!item || typeof item.dataUrl !== "string" || !item.dataUrl.trim()) {
      continue;
    }
    const match = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
      item.dataUrl.trim(),
    );
    if (!match) {
      throw new ValidacaoLaudoError("Formato de imagem inválido. Envie apenas JPEG, PNG ou WebP.");
    }
    const bytes = Buffer.from(match[1], "base64");
    if (bytes.length === 0 || bytes.length > MAX_FOTO_BYTES) {
      throw new ValidacaoLaudoError("Cada foto deve ter no máximo 2 MB.");
    }
    const detected = detectImageMime(bytes);
    if (!detected) {
      throw new ValidacaoLaudoError("Assinatura do arquivo de imagem inválida.");
    }
    const hash = createHash("sha256").update(bytes).digest("hex");
    validadas.push({
      nomeOriginal: sanitizarNomeFoto(item.nome, `foto-${i + 1}.${detected.ext}`),
      mimeType: detected.mimeType,
      ext: detected.ext,
      bytes,
      hash,
    });
  }
  return validadas;
}

function pathInside(parent: string, child: string): boolean {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

async function ensurePublicUploadPrivateRoot(): Promise<string> {
  const configured = process.env.NEXUS_PRIVATE_STORAGE_PATH?.trim();
  const rootTarget = path.resolve(
    configured || path.resolve(process.cwd(), ".nexus-private-files"),
  );
  const publicRoot = path.resolve(process.cwd(), "public");
  if (pathInside(publicRoot, rootTarget)) {
    throw new Error("NEXUS_PRIVATE_STORAGE_PATH não pode estar dentro de public/.");
  }
  await mkdir(rootTarget, { recursive: true, mode: 0o700 });
  const resolved = await realpath(rootTarget);
  if (pathInside(publicRoot, resolved)) {
    throw new Error("Armazenamento privado resolve para dentro de public/.");
  }
  await chmod(resolved, 0o700);
  return resolved;
}

export class ValidacaoLaudoError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "ValidacaoLaudoError";
  }
}

const FUSO = "America/Sao_Paulo";

function formatarHora(data: Date): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: FUSO,
  }).formatToParts(data);
  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${h}h${m}`;
}

function formatarDiaHora(data: Date): string {
  const dia = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: FUSO,
  }).format(data);
  return `${dia}, ${formatarHora(data)}`;
}

function mapearNivel(severidade: string): NivelAlertaMobile {
  switch (severidade) {
    case "atencao":
      return "atencao";
    case "alerta":
      return "severo";
    case "emergencia":
      return "extremo";
    default:
      return "informativo";
  }
}

function acoesPadrao(nivel: NivelAlertaMobile): string[] {
  if (nivel === "extremo") {
    return [
      "Procure local seguro ou abrigo aberto imediatamente.",
      "Leve documentos, remédios de uso contínuo e água.",
      "Em emergência, ligue 199 (Defesa Civil) ou 193 (Bombeiros).",
    ];
  }
  if (nivel === "severo") {
    return [
      "Fique em local fechado, longe de janelas.",
      "Guarde objetos soltos e evite áreas alagadas ou fios caídos.",
      "Acompanhe as atualizações e tenha o 199 à mão.",
    ];
  }
  return [
    "Acompanhe a previsão do tempo e os avisos da Defesa Civil.",
    "Evite áreas com histórico de alagamento ou risco durante chuva forte.",
  ];
}

export async function listarAlertasPublicos(): Promise<AlertaPublicoDto[]> {
  return withReadOnlyTransaction(
    { reason: "Consulta pública de alertas ativos" },
    async (client) => {
      const res = await client.query<{
        id: string;
        titulo: string;
        mensagem: string;
        severidade: string;
        emitido_em: Date;
        valido_desde: Date;
        valido_ate: Date;
        fonte: string;
        areas: string[];
      }>(`
        SELECT
          a.id::text,
          a.titulo,
          a.mensagem,
          a.severidade,
          a.emitido_em,
          a.valido_desde,
          a.valido_ate,
          a.fonte,
          coalesce(array_agg(DISTINCT ar.nome) FILTER (WHERE ar.nome IS NOT NULL), '{}') AS areas
        FROM publico.alertas a
        LEFT JOIN publico.alertas_areas aa ON aa.alerta_id = a.id
        LEFT JOIN publico.areas ar ON ar.id = aa.area_id
        GROUP BY a.id, a.titulo, a.mensagem, a.severidade, a.emitido_em, a.valido_desde, a.valido_ate, a.fonte
        ORDER BY
          CASE a.severidade
            WHEN 'emergencia' THEN 4
            WHEN 'alerta' THEN 3
            WHEN 'atencao' THEN 2
            ELSE 1
          END DESC,
          a.emitido_em DESC
      `);

      return res.rows.map((row) => {
        const nivel = mapearNivel(row.severidade);
        const areas = row.areas.filter(Boolean);
        const onde = areas.length > 0 ? `nas áreas: ${areas.join(", ")}.` : "em Pelotas.";
        const ate = formatarDiaHora(row.valido_ate);
        return {
          id: row.id,
          nivel,
          fonte: row.fonte,
          titulo: row.titulo,
          resumo: `${areas.length > 0 ? areas.join(", ") : "Pelotas"} · válido até ${ate}`,
          quando: `Válido até ${ate}`,
          onde,
          impacto: row.mensagem,
          acoes: acoesPadrao(nivel),
          emitidoEm: row.emitido_em.toISOString(),
          atualizadoEm: row.emitido_em.toISOString(),
          validoAte: row.valido_ate.toISOString(),
          proximaAtualizacao: formatarHora(row.valido_ate),
          textoOficial: row.mensagem,
        };
      });
    },
  );
}

export async function listarAbrigosPublicos(): Promise<AbrigoPublicoDto[]> {
  return withReadOnlyTransaction(
    { reason: "Consulta pública de abrigos em operação" },
    async (client) => {
      const res = await client.query<{
        id: string;
        nome: string;
        contato_publico: string | null;
        logradouro: string | null;
        numero: string | null;
        bairro: string | null;
        municipio: string;
        uf: string;
        lat: number | null;
        lng: number | null;
        inicio: Date;
        capacidade_operacional: number;
        ocupadas: number;
      }>(`
        SELECT
          ab.id::text,
          ab.nome,
          ab.contato_publico,
          ab.logradouro,
          ab.numero,
          ab.bairro,
          ab.municipio,
          ab.uf,
          ST_Y(ab.ponto) AS lat,
          ST_X(ab.ponto) AS lng,
          ab.inicio,
          ab.capacidade_operacional,
          coalesce(max(oa.ocupacao), 0)::int AS ocupadas
        FROM publico.abrigos ab
        LEFT JOIN dc.ocupacao_abrigos oa ON oa.abrigo_id = ab.id
        GROUP BY
          ab.id, ab.nome, ab.contato_publico, ab.logradouro, ab.numero,
          ab.bairro, ab.municipio, ab.uf, ab.ponto, ab.inicio, ab.capacidade_operacional
        ORDER BY ab.nome ASC
      `);

      return res.rows.map((row) => {
        const endereco = [row.logradouro, row.numero].filter(Boolean).join(", ") || "Endereço a confirmar";
        const recursos = row.contato_publico
          ? `Contato público: ${row.contato_publico}. Leve documentos e remédios de uso contínuo.`
          : "Leve documentos e remédios de uso contínuo.";
        return {
          id: row.id,
          nome: row.nome,
          nomeCurto: row.nome,
          endereco,
          bairro: row.bairro || row.municipio,
          lat: Number(row.lat ?? -31.7654),
          lng: Number(row.lng ?? -52.3376),
          capacidade: row.capacidade_operacional,
          ocupadas: row.ocupadas,
          ocupacaoAtualizadaEm: row.inicio.toISOString(),
          aberto: true,
          aceitaAnimais: false,
          recursos,
        };
      });
    },
  );
}

function extrairContornoGeoJson(geojsonRaw: string): [number, number][] {
  try {
    const geo = JSON.parse(geojsonRaw) as {
      type?: string;
      coordinates?: unknown;
    };
    if (geo.type === "Polygon" && Array.isArray(geo.coordinates)) {
      const ring = geo.coordinates[0];
      if (Array.isArray(ring)) {
        return ring
          .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2)
          .map(([lng, lat]) => [lat, lng]);
      }
    }
    if (geo.type === "MultiPolygon" && Array.isArray(geo.coordinates)) {
      const firstPoly = geo.coordinates[0];
      if (Array.isArray(firstPoly) && Array.isArray(firstPoly[0])) {
        return (firstPoly[0] as unknown[])
          .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2)
          .map(([lng, lat]) => [lat, lng]);
      }
    }
  } catch {
    // Geometria não poligonal ou inválida para o contorno simplificado
  }
  return [];
}

function centroideContorno(contorno: [number, number][]): [number, number] {
  if (contorno.length === 0) return [-31.7654, -52.3376];
  let sumLat = 0;
  let sumLng = 0;
  for (const [lat, lng] of contorno) {
    sumLat += lat;
    sumLng += lng;
  }
  return [sumLat / contorno.length, sumLng / contorno.length];
}

export async function obterMapaPublico(): Promise<DadosMapaPublicoDto> {
  return withReadOnlyTransaction(
    { reason: "Consulta pública de áreas geográficas" },
    async (client) => {
      const res = await client.query<{
        id: string;
        nome: string;
        categoria: string;
        geojson: string;
        valida_desde: Date;
      }>(`
        SELECT
          id::text,
          nome,
          categoria,
          ST_AsGeoJSON(geometria) AS geojson,
          valida_desde
        FROM publico.areas
        ORDER BY valida_desde DESC, nome ASC
      `);

      const alagamento: DadosMapaPublicoDto["alagamento"] = [];
      let ventos: DadosMapaPublicoDto["ventos"] = {
        titulo: "Sem faixa de vento forte ativa",
        descricao: "Nenhuma faixa de vento prevista foi publicada no momento.",
        rotulo: "",
        posicaoRotulo: [-31.7654, -52.3376],
        contorno: [],
      };
      let atualizadoEm = new Date().toISOString();

      if (res.rows[0]) {
        atualizadoEm = res.rows[0].valida_desde.toISOString();
      }

      for (const row of res.rows) {
        const contorno = extrairContornoGeoJson(row.geojson);
        if (contorno.length < 3) continue;
        if (row.categoria === "vento_previsto") {
          ventos = {
            titulo: row.nome,
            descricao: "Área publicada pela Defesa Civil para monitoramento de ventos.",
            rotulo: row.nome,
            posicaoRotulo: centroideContorno(contorno),
            contorno,
          };
        } else {
          alagamento.push({
            id: row.id,
            nome: row.nome,
            risco: row.categoria === "risco_enchente" || row.categoria === "area_atingida" ? "alto" : "medio",
            contorno,
          });
        }
      }

      return { atualizadoEm, alagamento, ventos };
    },
  );
}

function soDigitos(v: string): string {
  return v.replace(/\D/g, "");
}

function cpfValido(v: string): boolean {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(d[i]) * (len + 1 - i);
    const mod = (soma * 10) % 11;
    return mod === 10 ? 0 : mod;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

const MAPA_TIPO_OCORRENCIA: Record<string, string> = {
  desabamento: "risco_desabamento",
  alagamento: "inundacao",
  irregular: "moradia_irregular",
  arvore: "arvore_em_risco",
  outra: "outro",
};

export async function criarSolicitacaoLaudoPublico(
  entrada: EntradaLaudoPublico,
): Promise<{ protocolo: string; recebidoEm: string; etapa: EtapaPedidoMobile }> {
  const chave = entrada.chaveEnvio;
  if (chave !== undefined && (typeof chave !== "string" || !/^[a-zA-Z0-9_-]{12,80}$/.test(chave))) {
    throw new ValidacaoLaudoError("Identificador de envio inválido.");
  }
  const hashPedido = chave ? createHash("sha256").update(JSON.stringify(entrada)).digest("hex") : null;
  const codigoTipo = MAPA_TIPO_OCORRENCIA[entrada.situacao];
  if (!codigoTipo) {
    throw new ValidacaoLaudoError("Situação da moradia inválida.");
  }

  const logradouro = entrada.endereco?.logradouro?.trim() ?? "";
  if (!logradouro && (entrada.endereco?.lat === undefined || entrada.endereco?.lng === undefined)) {
    throw new ValidacaoLaudoError("Informe o endereço ou a localização da moradia.");
  }

  const nome = entrada.responsavel?.nome?.trim() ?? "";
  if (nome.split(/\s+/).length < 2) {
    throw new ValidacaoLaudoError("Informe o nome completo do responsável.");
  }

  const cpf = soDigitos(entrada.responsavel?.cpf ?? "");
  if (!cpfValido(cpf)) {
    throw new ValidacaoLaudoError("CPF inválido.");
  }

  const telefone = soDigitos(entrada.responsavel?.telefone ?? "");
  if (telefone.length < 10 || telefone.length > 11) {
    throw new ValidacaoLaudoError("Telefone com DDD inválido.");
  }

  const cep = soDigitos(entrada.endereco?.cep ?? "") || null;
  const bairro = entrada.endereco?.bairro?.trim() || null;
  const municipio = entrada.endereco?.cidade?.trim() || "Pelotas";
  const ufRaw = (entrada.endereco?.uf?.trim() || "RS").toUpperCase();
  const uf = /^[A-Z]{2}$/.test(ufRaw) ? ufRaw : "RS";
  const lat = typeof entrada.endereco?.lat === "number" && Number.isFinite(entrada.endereco.lat)
    ? entrada.endereco.lat
    : null;
  const lng = typeof entrada.endereco?.lng === "number" && Number.isFinite(entrada.endereco.lng)
    ? entrada.endereco.lng
    : null;
  const precisao =
    typeof entrada.endereco?.precisaoMetros === "number" &&
    Number.isFinite(entrada.endereco.precisaoMetros) &&
    entrada.endereco.precisaoMetros >= 0
      ? entrada.endereco.precisaoMetros
      : null;

  const fotos = validarFotosLaudo(entrada.fotos);
  const arquivosGravados: {
    caminhoAbs: string;
    chave: string;
    foto: FotoValidada;
  }[] = [];

  try {
    return await withTransaction(
      { reason: "Solicitação de laudo enviada pelo app da população" },
      async (client) => {
      if (chave && hashPedido) {
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", ["laudo-publico:" + chave]);
        const anterior = await client.query<{ numero: string; recebido_em: Date; hash_pedido: string }>(
          `SELECT p.numero, r.recebido_em, r.hash_pedido
             FROM dc.reenvio_laudo_publico r JOIN dc.protocolo p ON p.id = r.protocolo_id
            WHERE r.chave = $1`,
          [chave],
        );
        const envio = anterior.rows[0];
        if (envio) {
          if (envio.hash_pedido !== hashPedido) {
            throw new ValidacaoLaudoError("Este identificador já foi usado para outro pedido.", 409);
          }
          return { protocolo: envio.numero, recebidoEm: envio.recebido_em.toISOString(), etapa: "recebido" };
        }
      }

      if (fotos.length > 0) {
        const privateRoot = await ensurePublicUploadPrivateRoot();
        const pasta = path.join(privateRoot, "laudo-publico");
        await mkdir(pasta, { recursive: true, mode: 0o700 });
        for (const foto of fotos) {
          const nomeDisco = `${randomUUID()}.${foto.ext}`;
          const chave = `laudo-publico/${nomeDisco}`;
          const caminhoAbs = path.join(pasta, nomeDisco);
          await writeFile(caminhoAbs, foto.bytes, { mode: 0o600 });
          arquivosGravados.push({ caminhoAbs, chave, foto });
        }
      }

      const tipoRes = await client.query<{ id: string }>(
        "SELECT id FROM dc.tipo_ocorrencia WHERE codigo = $1 LIMIT 1",
        [codigoTipo],
      );
      const tipoId = tipoRes.rows[0]?.id;
      if (!tipoId) {
        throw new Error(`Catálogo tipo_ocorrencia sem código ${codigoTipo}.`);
      }

      const localRes = await client.query<{ id: string }>(
        `
        INSERT INTO dc.local (logradouro, bairro, municipio, uf, cep, ponto, precisao_m, origem)
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          CASE WHEN $6::double precision IS NOT NULL AND $7::double precision IS NOT NULL
            THEN ST_SetSRID(ST_MakePoint($7::double precision, $6::double precision), 4326)
            ELSE NULL
          END,
          $8,
          'app_populacao'
        )
        RETURNING id
        `,
        [logradouro || null, bairro, municipio, uf, cep, lat, lng, precisao],
      );
      const localId = localRes.rows[0].id;

      const imovelRes = await client.query<{ id: string }>(
        `
        INSERT INTO dc.imovel (local_id, tipo, descricao)
        VALUES ($1, 'residencia', $2)
        RETURNING id
        `,
        [localId, `Moradia informada via app (${entrada.situacao})`],
      );
      const imovelId = imovelRes.rows[0].id;

      const pessoaExistente = await client.query<{ id: string }>(
        "SELECT id FROM dc.pessoa WHERE cpf = $1 LIMIT 1",
        [cpf],
      );
      let pessoaId = pessoaExistente.rows[0]?.id;
      if (!pessoaId) {
        const novaPessoa = await client.query<{ id: string }>(
          `
          INSERT INTO dc.pessoa (nome, cpf, telefone)
          VALUES ($1, $2, $3)
          RETURNING id
          `,
          [nome, cpf, telefone],
        );
        pessoaId = novaPessoa.rows[0].id;
      }

      const ocorrenciaRes = await client.query<{ id: string; recebido_em: Date }>(
        `
        INSERT INTO dc.ocorrencia (
          classificacao, tipo_ocorrencia_id, local_id, imovel_id, recebido_em, descricao, prioridade, situacao
        )
        VALUES (
          'individual',
          $1,
          $2,
          $3,
          clock_timestamp(),
          $4,
          'nao_avaliada',
          'recebida'
        )
        RETURNING id, recebido_em
        `,
        [tipoId, localId, imovelId, `Pedido de laudo pelo app da população (${entrada.situacao})`],
      );
      const ocorrenciaId = ocorrenciaRes.rows[0].id;
      const recebidoEm = ocorrenciaRes.rows[0].recebido_em.toISOString();

      await client.query(
        `
        INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem)
        VALUES ($1, $2, 'solicitante', clock_timestamp(), 'app_populacao')
        `,
        [pessoaId, ocorrenciaId],
      );

      await client.query("SELECT pg_advisory_xact_lock(hashtext('nexo_protocolo_seq'))");
      const ano = new Date().getUTCFullYear();
      const seqRes = await client.query<{ prox: number }>(
        `
        SELECT coalesce(
          max((regexp_match(numero, '^PRT-[0-9]{4}-([0-9]+)$'))[1]::int),
          400
        ) + 1 AS prox
        FROM dc.protocolo
        WHERE numero ~ ('^PRT-' || $1::text || '-[0-9]+$')
        `,
        [ano],
      );
      const numero = `PRT-${ano}-${String(seqRes.rows[0].prox).padStart(4, "0")}`;

      const protocoloRes = await client.query<{ id: string }>(
        `
        INSERT INTO dc.protocolo (numero, ocorrencia_id, finalidade, aberto_em, situacao)
        VALUES ($1, $2, 'Solicitação de laudo habitacional', clock_timestamp(), 'aberto')
        RETURNING id
        `,
        [numero, ocorrenciaId],
      );
      const protocoloId = protocoloRes.rows[0].id;

      await client.query(
        `
        INSERT INTO dc.solicitacao_laudo (protocolo_id, solicitante_id, imovel_id, finalidade, solicitada_em, situacao)
        VALUES ($1, $2, $3, 'Laudo técnico da moradia para programa habitacional', clock_timestamp(), 'solicitada')
        `,
        [protocoloId, pessoaId, imovelId],
      );

      for (let i = 0; i < arquivosGravados.length; i++) {
        const { chave, foto } = arquivosGravados[i];
        const arqRes = await client.query<{ id: string }>(
          `
          INSERT INTO dc.arquivo (
            chave_armazenamento, nome_original, mime_type, tamanho_bytes,
            hash_conteudo, recebido_em, origem, situacao
          )
          VALUES ($1, $2, $3, $4, $5, clock_timestamp(), 'app_populacao', 'recebido')
          RETURNING id
          `,
          [chave, foto.nomeOriginal, foto.mimeType, foto.bytes.length, foto.hash],
        );
        await client.query(
          `
          INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
          VALUES ($1, $2, $3)
          `,
          [ocorrenciaId, arqRes.rows[0].id, `Foto ${i + 1} enviada pelo app da população`],
        );
      }

      if (chave && hashPedido) {
        await client.query(
          "INSERT INTO dc.reenvio_laudo_publico (chave, hash_pedido, protocolo_id, recebido_em) VALUES ($1, $2, $3, $4)",
          [chave, hashPedido, protocoloId, recebidoEm],
        );
      }

      return { protocolo: numero, recebidoEm, etapa: "recebido" };
    },
  );
  } catch (error) {
    for (const item of arquivosGravados) {
      await unlink(item.caminhoAbs).catch(() => {});
    }
    throw error;
  }
}

export async function consultarStatusProtocolos(
  numerosBrutos: string[],
): Promise<{ protocolo: string; etapa: EtapaPedidoMobile; etapaDesde: string }[]> {
  const unicos = Array.from(
    new Set(
      numerosBrutos
        .map((n) => n.trim().toUpperCase())
        .filter((n) => /^PRT-\d{4}-\d{1,8}$/.test(n)),
    ),
  ).slice(0, 20);

  if (unicos.length === 0) return [];

  return withReadOnlyTransaction(
    { reason: "Consulta de andamento de protocolos do app" },
    async (client) => {
      const res = await client.query<{
        numero: string;
        protocolo_situacao: string;
        atualizado_em: Date;
        laudo_situacao: string | null;
        vistoria_situacao: string | null;
        tem_documento: boolean;
      }>(
        `
        SELECT
          p.numero,
          p.situacao AS protocolo_situacao,
          p.atualizado_em,
          sl.situacao AS laudo_situacao,
          (
            SELECT v.situacao
            FROM dc.vistoria v
            WHERE v.protocolo_id = p.id
            ORDER BY v.atualizado_em DESC
            LIMIT 1
          ) AS vistoria_situacao,
          EXISTS(SELECT 1 FROM dc.documento_emitido d WHERE d.protocolo_id = p.id) AS tem_documento
        FROM dc.protocolo p
        LEFT JOIN dc.solicitacao_laudo sl ON sl.protocolo_id = p.id
        WHERE p.numero = ANY($1::text[])
        `,
        [unicos],
      );

      return res.rows.map((row) => {
        let etapa: EtapaPedidoMobile = "recebido";
        if (row.protocolo_situacao === "encerrado") {
          etapa = "concluido";
        } else if (row.tem_documento || row.laudo_situacao === "atendida") {
          etapa = "laudo_emitido";
        } else if (row.vistoria_situacao === "agendada" || row.vistoria_situacao === "realizada") {
          etapa = "vistoria";
        } else if (
          row.laudo_situacao === "em_analise" ||
          row.laudo_situacao === "deferida" ||
          row.protocolo_situacao === "em_analise" ||
          row.protocolo_situacao === "em_execucao" ||
          row.protocolo_situacao === "em_triagem" ||
          row.protocolo_situacao === "em_andamento"
        ) {
          etapa = "em_analise";
        }
        return {
          protocolo: row.numero,
          etapa,
          etapaDesde: row.atualizado_em.toISOString(),
        };
      });
    },
  );
}
