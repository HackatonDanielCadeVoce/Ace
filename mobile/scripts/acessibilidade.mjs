// Verificação automática com axe-core (WCAG 2.0/2.1/2.2 A e AA) nas telas do app.
// Uso: npm run preview (em outro terminal) e
//      AXE_PATH=caminho/para/axe.min.js node scripts/acessibilidade.mjs [http://localhost:4173]
// Precisa de "playwright" e "axe-core" instalados (não são dependências do app).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const AXE = readFileSync(process.env.AXE_PATH ?? 'node_modules/axe-core/axe.min.js', 'utf8');
const ROTAS = [
  '/',
  '/alerta',
  '/mapa',
  '/mapa?modo=alagamento',
  '/mapa?modo=ventos',
  '/relatar',
  '/laudo/1',
  '/laudo/2',
  '/pedidos',
  '/entrar',
];

const navegador = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
let total = 0;
for (const rota of ROTAS) {
  await pagina.goto(`${BASE}/#${rota}`);
  await pagina.waitForTimeout(rota.startsWith('/mapa') ? 1500 : 300);
  await pagina.addScriptTag({ content: AXE });
  const r = await pagina.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const res = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    });
    return res.violations.map((v) => ({
      id: v.id,
      impacto: v.impact,
      ajuda: v.help,
      alvos: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
    }));
  });
  total += r.length;
  console.log(`${rota}: ${r.length === 0 ? 'sem violações' : `${r.length} violações`}`);
  for (const v of r) console.log(`  [${v.impacto}] ${v.id}: ${v.ajuda}\n    ${v.alvos.join('\n    ')}`);
}
await navegador.close();
process.exitCode = total ? 1 : 0;
