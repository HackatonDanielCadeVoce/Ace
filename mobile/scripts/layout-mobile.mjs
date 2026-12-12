// Uso com o preview rodando: node scripts/layout-mobile.mjs [http://localhost:4173]
// Requer o pacote opcional playwright e o Chromium. Use BROWSER=webkit para testar WebKit.
import assert from 'node:assert/strict';
import { chromium, devices, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const usarWebKit = process.env.BROWSER === 'webkit';
const navegador = await (usarWebKit ? webkit : chromium).launch();
const PERFIS = [
  { nome: '390 × 844', viewport: { width: 390, height: 844 }, areas: [0, 0, 0, 0] },
  { nome: '320 × 568 com barras', viewport: { width: 320, height: 568 }, areas: [24, 0, 24, 0] },
  { nome: '844 × 390 com recorte lateral', viewport: { width: 844, height: 390 }, areas: [0, 44, 21, 44] },
];
const ROTAS = [
  '/', '/alerta', '/mapa', '/mapa?modo=abrigos', '/mapa?modo=alagamento', '/mapa?modo=ventos', '/relatar',
  '/laudo/1', '/laudo/2', '/laudo/enviado', '/pedidos', '/entrar',
];

async function verificarTela(pagina, perfil, rota) {
  const [topo, direita, rodape, esquerda] = perfil.areas;
  const medidas = await pagina.evaluate(() => {
    const tela = document.querySelector('.tela');
    const rolagem = tela.querySelector(':scope > :is(main, .tela__rolagem)');
    const caixa = (elemento) => elemento?.getBoundingClientRect().toJSON();
    return {
      janela: caixa(tela),
      cabecalho: caixa(tela.querySelector('.cab__linha')),
      barra: caixa(tela.querySelector(':scope > :is(.barra-acoes, .nav-inferior)')),
      conteudo: caixa(rolagem),
      largura: rolagem.clientWidth,
      larguraRolavel: rolagem.scrollWidth,
      altura: rolagem.clientHeight,
      alturaRolavel: rolagem.scrollHeight,
    };
  });
  const contexto = `${perfil.nome} ${rota}`;
  assert.ok(medidas.janela.left >= esquerda - 1, `${contexto}: recorte esquerdo`);
  assert.ok(medidas.janela.right <= perfil.viewport.width - direita + 1, `${contexto}: recorte direito`);
  assert.equal(medidas.cabecalho.top, topo, `${contexto}: área segura do cabeçalho`);
  assert.ok(medidas.altura > 0, `${contexto}: conteúdo visível`);
  assert.ok(medidas.larguraRolavel <= medidas.largura + 1, `${contexto}: sem rolagem horizontal`);
  if (medidas.barra) {
    assert.equal(medidas.barra.bottom, perfil.viewport.height - rodape, `${contexto}: área segura do rodapé`);
    assert.ok(medidas.conteudo.bottom <= medidas.barra.top + 1, `${contexto}: rodapé não cobre o conteúdo`);
  }

  if (medidas.alturaRolavel > medidas.altura) {
    const rolagem = pagina.locator('.tela > :is(main, .tela__rolagem)');
    await rolagem.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    assert.ok(await rolagem.evaluate((el) => el.scrollTop > 0), `${contexto}: fim do conteúdo alcançável`);
    const barra = medidas.barra && await pagina.locator('.tela > :is(.barra-acoes, .nav-inferior)').boundingBox();
    if (barra) assert.equal(barra.y, medidas.barra.top, `${contexto}: rodapé fica no lugar durante a rolagem`);
    assert.equal(await pagina.evaluate(() => window.scrollY), 0, `${contexto}: somente o conteúdo rola`);
  }
}

try {
  for (const perfil of PERFIS) {
    const contexto = await navegador.newContext({
      ...devices[usarWebKit ? 'iPhone 13' : 'Pixel 7'],
      viewport: perfil.viewport,
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      serviceWorkers: 'block',
    });
    await contexto.addInitScript((areas) => {
      document.addEventListener('DOMContentLoaded', () => {
        ['top', 'right', 'bottom', 'left'].forEach((lado, i) => {
          document.documentElement.style.setProperty(`--safe-area-inset-${lado}`, `${areas[i]}px`);
        });
      }, { once: true });
    }, perfil.areas);
    // A interface precisa continuar utilizável quando os tiles externos falham.
    await contexto.route('https://tile.openstreetmap.org/**', (rota) => rota.abort());
    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on('pageerror', (erro) => erros.push(erro.stack ?? erro.message));

    for (const rota of ROTAS) {
      await pagina.goto(`${BASE}/#${rota}`);
      await pagina.reload();
      await pagina.locator('.tela').waitFor();
      await pagina.evaluate(() => document.fonts.ready);
      if (rota.startsWith('/mapa')) await pagina.locator('.leaflet-container').waitFor();
      if (rota === '/mapa?modo=alagamento') {
        await pagina.getByRole('heading', { name: 'Simulação de inundação' }).waitFor();
        await pagina.locator('.mapa-cenario-resumo dt').filter({ hasText: 'Pessoas possivelmente atingidas' }).waitFor();
        await pagina.locator('.leaflet-mancha-cenario-pane canvas').waitFor();
        const areas = pagina.getByRole('list', { name: 'Áreas na simulação de inundação' });
        assert.equal(await areas.getByRole('button').count(), 11);
        assert.ok(await pagina.locator('.via-cenario').count() > 0, `${perfil.nome}: vias afetadas no cenário`);

        const agua = pagina.getByRole('button', { name: 'Água', exact: true });
        await agua.tap();
        await pagina.locator('.leaflet-mancha-cenario-pane canvas').waitFor({ state: 'detached' });
        await agua.tap();
        await pagina.locator('.leaflet-mancha-cenario-pane canvas').waitFor();

        await pagina.getByRole('button', { name: 'Acessos', exact: true }).tap();
        await pagina.locator('.via-cenario').first().waitFor({ state: 'detached' });
        await pagina.getByRole('button', { name: 'Áreas', exact: true }).tap();
        await pagina.locator('.setor-sgb').first().waitFor({ state: 'detached' });
        await pagina.getByLabel('Ordenar áreas').selectOption('nome');
        assert.match(await areas.getByRole('button').first().textContent(), /Bairro Porto/);
        await areas.getByRole('button', { name: /Colônia de Pescadores Z3/ }).tap();
        await pagina.getByRole('region', { name: 'Área selecionada' }).getByText('Colônia de Pescadores Z3').waitFor();
        await pagina.locator('.setor-sgb[stroke-width="4"]').waitFor();
        assert.equal(await pagina.locator('.setor-sgb').count(), 11, `${perfil.nome}: seleção reexibe as áreas`);
        await pagina.getByRole('button', { name: 'Limpar seleção' }).tap();
        await pagina.getByRole('region', { name: 'Área selecionada' }).waitFor({ state: 'hidden' });
      }
      await verificarTela(pagina, perfil, rota);
    }

    await pagina.goto(`${BASE}/#/mapa`);
    const setores = pagina.getByRole('list', { name: 'Áreas de risco de inundação' }).getByRole('button');
    await setores.first().waitFor();
    await pagina.locator('.setor-sgb').first().waitFor();
    assert.equal(await setores.count(), 11, `${perfil.nome}: onze setores do SGB na lista`);
    assert.equal(await pagina.locator('.setor-sgb').count(), 11, `${perfil.nome}: onze polígonos no mapa`);
    assert.equal(await pagina.locator('.marcador-voce').count(), 0, `${perfil.nome}: sem localização de exemplo`);
    await pagina.locator('.limite-pelotas').waitFor();
    await pagina.getByRole('heading', { name: 'Risco de inundação' }).waitFor();
    await pagina.getByText('Opções do mapa', { exact: true }).tap();
    await pagina.getByLabel('O que ver no mapa').selectOption('recorrencia');
    await pagina.getByRole('list', { name: 'Legenda das áreas de risco' }).getByText('Mais frequente', { exact: true }).waitFor();
    await pagina.getByLabel('O que ver no mapa').selectOption('populacao');
    await setores.filter({ hasText: 'pessoas estimadas' }).first().waitFor();
    await pagina.getByRole('button', { name: /Colônia de Pescadores Z3/ }).tap();
    await pagina.getByRole('button', { name: /Colônia de Pescadores Z3/, pressed: true }).waitFor();
    await contexto.setOffline(true);
    await pagina.getByLabel('Tipo de mapa').selectOption('osm-escuro');
    await pagina.locator('.mapa__leaflet--escuro').waitFor();
    await pagina.getByText('O fundo do mapa está indisponível. As áreas e os pontos continuam visíveis.').waitFor();
    assert.equal(await pagina.locator('.setor-sgb').count(), 11, `${perfil.nome}: setores visíveis sem tiles`);
    await contexto.setOffline(false);

    await pagina.goto(`${BASE}/#/`);
    await pagina.locator('.previsao').waitFor();
    const valores = await pagina.locator('.previsao dd').evaluateAll((itens) => itens.map((item) => item.offsetTop));
    assert.equal(valores.length, 3);
    assert.equal(new Set(valores).size, 1, `${perfil.nome}: valores da previsão alinhados`);

    await pagina.getByRole('link', { name: /Veja o que fazer/ }).tap();
    await pagina.getByRole('heading', { name: /Ventos fortes e granizo/ }).waitFor();
    assert.equal(await pagina.locator('.tela__rolagem').evaluate((el) => el.scrollTop), 0);
    await pagina.getByRole('link', { name: 'Voltar', exact: true }).tap();
    await pagina.locator('.previsao').waitFor();
    assert.equal(await pagina.locator('#conteudo').evaluate((el) => el.scrollTop), 0);

    await pagina.getByRole('link', { name: /Pedir laudo da moradia/ }).tap();
    await pagina.getByRole('button', { name: 'Continuar' }).tap();
    await pagina.waitForFunction(() => document.activeElement?.getAttribute('name') === 'situacao');
    await pagina.getByLabel('Risco de desabamento ou deslizamento').check();
    await pagina.getByLabel('CEP da moradia').fill('96015560');
    await pagina.getByLabel('Rua e número').fill('Rua Exemplo, 120');
    await pagina.getByRole('button', { name: 'Continuar' }).tap();
    await pagina.getByLabel('Nome completo').fill('Joana da Silva Pereira');
    await pagina.getByLabel('CPF').fill('12345678909');
    await pagina.getByLabel('Telefone com WhatsApp').fill('53981234567');
    await pagina.getByRole('button', { name: 'Continuar' }).tap();
    await pagina.getByRole('heading', { name: 'Confira antes de enviar' }).waitFor();
    await verificarTela(pagina, perfil, '/laudo/3');
    await pagina.getByLabel(/Declaro que as informações/).check();
    await pagina.getByRole('button', { name: 'Enviar pedido' }).tap();
    await pagina.getByRole('heading', { name: 'Pedido enviado' }).waitFor();
    await verificarTela(pagina, perfil, '/laudo/enviado com protocolo');

    await pagina.goto(`${BASE}/#/entrar`);
    await pagina.getByRole('button', { name: 'Entrar com gov.br' }).tap();
    await pagina.getByRole('heading', { name: 'Cadastro Único', exact: true }).waitFor();
    await verificarTela(pagina, perfil, '/cadunico');

    assert.deepEqual(erros, [], `${perfil.nome}: sem erros JavaScript`);
    console.log(`${perfil.nome}: ${ROTAS.length + 3} estados, área segura, rolagem, previsão e navegação OK`);
    await contexto.close();
  }
} finally {
  await navegador.close();
}
