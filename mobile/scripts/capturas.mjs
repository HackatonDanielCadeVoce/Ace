// Capturas de tela e checagens rápidas de acessibilidade com Playwright (opcional).
// Uso: npm run build && npm run preview  (em outro terminal)
//      node scripts/capturas.mjs [http://localhost:4173] [pasta-de-saida]
// Precisa do pacote "playwright" instalado (global ou local) e de um Chromium.
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const SAIDA = process.argv[3] ?? 'capturas';
const fs = await import('node:fs');
fs.mkdirSync(SAIDA, { recursive: true });

const navegador = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
const ctx = await navegador.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo',
  geolocation: { latitude: -31.7775, longitude: -52.2445 },
  permissions: ['geolocation'],
});
const pagina = await ctx.newPage();
const erros = [];
pagina.on('pageerror', (e) => erros.push(String(e)));
pagina.on('console', (m) => m.type() === 'error' && erros.push(m.text()));

async function ir(rota, arquivo, { altura = 844, espera = 400 } = {}) {
  // Telas longas (A02) usam uma janela mais alta, como no canvas, para os rodapés fixos ficarem no lugar.
  await pagina.setViewportSize({ width: 390, height: altura });
  await pagina.goto(`${BASE}/#${rota}`);
  await pagina.waitForTimeout(espera);
  await pagina.screenshot({ path: `${SAIDA}/${arquivo}.png` });
  await pagina.setViewportSize({ width: 390, height: 844 });
  console.log('captura', arquivo);
}

await ir('/', 'A01-Inicio');
await ir('/alerta', 'A02-Alerta', { altura: 1520 });
await ir('/mapa', 'A03-Mapa', { espera: 2500 });
await ir('/mapa?modo=alagamento', 'A03-Mapa-alagamento', { espera: 1500 });
await ir('/mapa?modo=ventos', 'A03-Mapa-ventos', { espera: 1500 });
await ir('/relatar', 'A04-Relatar');
await ir('/laudo/1', 'A05-Laudo-situacao');

// Ordem de tabulação da tela inicial.
await pagina.goto(`${BASE}/#/`);
await pagina.waitForTimeout(300);
const ordem = [];
for (let i = 0; i < 12; i++) {
  await pagina.keyboard.press('Tab');
  ordem.push(
    await pagina.evaluate(() => {
      const el = document.activeElement;
      return `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50)}"`;
    }),
  );
}
console.log('Tab no Início:\n  ' + ordem.join('\n  '));

// Validação acessível na etapa 1: continuar sem preencher.
await pagina.goto(`${BASE}/#/laudo/1`);
await pagina.waitForTimeout(300);
await pagina.getByRole('button', { name: 'Continuar' }).click();
await pagina.waitForTimeout(200);
console.log('Foco após erro:', await pagina.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
await pagina.screenshot({ path: `${SAIDA}/A05-erros.png`, fullPage: true });

// Fluxo completo do laudo, sem internet (fila offline).
await pagina.getByLabel('Risco de desabamento ou deslizamento').check();
await pagina.getByLabel('CEP da moradia').fill('96015560');
await pagina.getByLabel('Rua e número').fill('Rua Exemplo, 120');
await pagina.getByLabel('Bairro (opcional)').fill('Areal');
await pagina.getByRole('button', { name: 'Continuar' }).click();
await pagina.waitForTimeout(200);
await pagina.getByLabel('Nome completo').fill('Joana da Silva Pereira');
await pagina.getByLabel('CPF').fill('12345678900');
await pagina.getByLabel('Telefone com WhatsApp').fill('53981234567');
await pagina.getByRole('button', { name: 'Continuar' }).click();
await pagina.waitForTimeout(200);
console.log('Erro de CPF:', await pagina.locator('#cpf-erro').textContent());
await pagina.screenshot({ path: `${SAIDA}/A06-erro-cpf.png`, fullPage: true });
await pagina.getByLabel('CPF').fill('12345678909');
await pagina.getByRole('button', { name: 'Continuar' }).click();
await pagina.waitForTimeout(200);
await pagina.getByLabel(/Declaro que as informações/).check();
await pagina.screenshot({ path: `${SAIDA}/A07-Laudo-revisar.png` });
await ctx.setOffline(true);
await pagina.getByRole('button', { name: 'Enviar pedido' }).click();
await pagina.waitForTimeout(800);
await pagina.screenshot({ path: `${SAIDA}/A08-salvo-offline.png` });
console.log('A08 offline:', await pagina.locator('h2').first().textContent());
await pagina.goto(`${BASE}/#/pedidos`).catch(() => {});
await pagina.evaluate(() => (location.hash = '/pedidos'));
await pagina.waitForTimeout(300);
await pagina.screenshot({ path: `${SAIDA}/A09-na-fila.png` });
await ctx.setOffline(false);
await pagina.waitForTimeout(2500);
await pagina.screenshot({ path: `${SAIDA}/A09-Meus-pedidos.png` });
console.log('A09 depois de voltar a internet:', (await pagina.locator('.chip').first().textContent()).trim());

await ir('/entrar', 'A10-Entrar');
await pagina.getByRole('button', { name: 'Entrar com gov.br' }).click();
await pagina.waitForTimeout(300);
await pagina.screenshot({ path: `${SAIDA}/A11-CadUnico.png` });

console.log(erros.length ? `Erros no console:\n  ${erros.join('\n  ')}` : 'Sem erros no console.');
await navegador.close();
