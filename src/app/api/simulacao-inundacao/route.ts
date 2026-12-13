import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getEngineBaseUrl, simularInundacaoViaEngine } from "@/lib/engine-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
let running = false;

function resolvePythonBinary(): string {
  if (process.env.NEXO_PYTHON?.trim()) return process.env.NEXO_PYTHON.trim();
  const venvBin =
    process.platform === "win32"
      ? path.join(process.cwd(), ".venv", "Scripts", "python.exe")
      : path.join(process.cwd(), ".venv", "bin", "python");
  if (fs.existsSync(venvBin)) return venvBin;
  return process.platform === "win32" ? "python" : "python3";
}

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 2048) return NextResponse.json({ error: "Dados muito grandes." }, { status: 413 });
  let input: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 2048) return NextResponse.json({ error: "Dados muito grandes." }, { status: 413 });
    input = JSON.parse(text);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error();
  } catch { return NextResponse.json({ error: "Informe condições válidas." }, { status: 400 }); }
  const limits = { water: [0, 3.5], rain: [0, 350], wind: [0, 140], horizon: [0, 72] } as const;
  for (const [key, [min, max]] of Object.entries(limits)) {
    const value = input[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (key === "horizon" && !Number.isInteger(value))) return NextResponse.json({ error: "Condições fora dos limites permitidos." }, { status: 400 });
  }
  const simInput = {
    water: Number(input.water),
    rain: Number(input.rain),
    wind: Number(input.wind),
    horizon: Number(input.horizon),
  };

  if (getEngineBaseUrl()) {
    const engineResult = await simularInundacaoViaEngine(simInput);
    if (engineResult) {
      return NextResponse.json(engineResult, {
        headers: { "Cache-Control": "no-store", "X-Nexo-Engine": "fastapi" },
      });
    }
  }

  if (running) return NextResponse.json({ error: "Outra simulação está em andamento. Tente novamente." }, { status: 429 });
  running = true;
  try {
    const output = await new Promise<string>((resolve, reject) => {
      const python = resolvePythonBinary();
      const child = spawn(python, [path.join(process.cwd(), "scripts", "simular_inundacao.py")], { cwd: process.cwd(), env: { ...process.env, PYTHONIOENCODING: "utf-8" }, windowsHide: true });
      let data = "", stderr = "";
      const timer = setTimeout(() => { child.kill(); reject(new Error("timeout")); }, 60000);
      child.stdout.setEncoding("utf8"); child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => { data += chunk; if (data.length > 2_000_000) child.kill(); });
      child.stderr.on("data", (chunk: string) => { stderr = (stderr + chunk).slice(-4000); });
      child.on("error", error => { clearTimeout(timer); reject(error); });
      child.on("close", code => { clearTimeout(timer); if (code === 0) resolve(data); else reject(new Error(stderr || "motor indisponível")); });
      child.stdin.on("error", () => {});
      child.stdin.end(JSON.stringify(simInput));
    });
    return NextResponse.json(JSON.parse(output), { headers: { "Cache-Control": "no-store", "X-Nexo-Engine": "python-spawn" } });
  } catch (error) {
    console.error("Falha no motor de simulação:", error);
    return NextResponse.json({ error: "Não foi possível executar a simulação. Verifique o motor e suas dependências." }, { status: 503 });
  } finally { running = false; }
}
