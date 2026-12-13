# NEXO · app da população

App da Defesa Civil de Pelotas para a população: alerta ativo, previsão, mapa de riscos e abrigos, relato de perdas pelo WhatsApp e pedido de laudo da moradia. É um **PWA** (instala pelo navegador, sem loja) e **funciona sem internet**.

Hackapel 2026 · equipe Ace. Decisão de stack em [`DECISAO-STACK.md`](DECISAO-STACK.md). Referências: [`design.md`](../design.md), [`docs/plano-de-telas.md`](../docs/plano-de-telas.md) e [`design/telas/`](../design/telas/).

## Como rodar

A tela inicial consulta condições estimadas para Pelotas pela [Open-Meteo](https://open-meteo.com/en/docs): temperatura do ar, precipitação no intervalo informado e vento com direção. Mostra data/hora em São Paulo, fonte e previsão das próximas três horas (temperatura, vento, volume e chance de precipitação). Atualiza ao abrir, a cada 15 minutos, ao recuperar conexão ou pelo botão Atualizar. Os dados vêm de modelos meteorológicos, não de estação local. Na falha, identifica o último resultado salvo; sem resultado anterior, mostra indisponibilidade em vez de números fictícios. Este bloco substitui a previsão resumida de exemplo; os demais dados demonstrativos do app permanecem identificados por sua implementação atual.

O app carrega o widget oficial **VLibras** em todas as telas, uma única vez por documento, conforme a [integração oficial](https://vlibras.gov.br/doc/widget/installation/webpageintegration.html). O botão permanece disponível durante a navegação. O carregamento e a tradução dependem de internet; o restante do app continua funcionando offline. Se o carregamento falhar, há nova tentativa quando a conexão voltar.

Requer Node.js 20 ou mais novo.

```bash
cd mobile
npm install
npm run dev        # servidor de desenvolvimento em http://localhost:5173 (e na rede local)
npm run build      # checa os tipos (tsc) e gera a versão de produção em dist/
npm run preview    # serve dist/ em http://localhost:4173 (e na rede local)
```

O service worker só é registrado na versão de produção: para testar instalação e modo offline, use `npm run build && npm run preview`.

**Demonstração com QR code:** publique a pasta `dist/` em qualquer hospedagem estática com HTTPS (GitHub Pages, Netlify, servidor da Prefeitura) e gere o QR code do endereço. As rotas usam `#` e os caminhos são relativos, então funciona em subpastas sem configurar o servidor. No Android, abra no Chrome e toque em "Adicionar à tela inicial" (ou "Instalar app").

## APK para Android (teste)

O app também é empacotado como APK com **Capacitor 8** (pasta `android/`). O GitHub Actions compila o APK a cada envio que mexe em `mobile/` (nas branches `mobile/app` e `main`) e publica numa Release.

- **Baixar a versão mais recente:** https://github.com/HackatonDanielCadeVoce/ace/releases/latest/download/nexo-teste.apk
- É uma versão de teste (debug). No Android, permita "instalar apps de fontes desconhecidas" para instalar.
- Para compilar na sua máquina (precisa de JDK 21 e Android SDK): `npm run build && npx cap sync android && cd android && ./gradlew assembleDebug`. O APK sai em `android/app/build/outputs/apk/debug/app-debug.apk`.
- Ícones e tela de abertura são gerados a partir de `assets/` com `npx @capacitor/assets generate --android`.
- No APK, o compartilhamento do Android WebView não oferece a Web Share API: "Avisar a família" usa as alternativas (copiar o texto ou abrir o WhatsApp).

## Como testar sem internet

### Ajustar condições da simulação

Em **Mapa → Simulação**, as quatro barras ajustam chuva em 24 horas, nível relativo da água, vento sul/sudeste e horizonte temporal. Toque em **Simular condições** para recalcular a mancha, os indicadores, os setores e os acessos. Os controles usam condições hipotéticas; o cenário anteriormente exibido permanece se houver falha na consulta.

Para recalcular no desenvolvimento, mantenha o servidor Next.js da raiz em execução (`npm run dev`, porta 3000) e o Vite do celular na porta 5173. O Vite encaminha `/api/simulacao-inundacao` ao backend da raiz, que executa `scripts/simular_inundacao.py` com Python e as dependências de `scripts/requirements-pelotas.txt`. `NEXO_PYTHON` permite indicar o executável Python no servidor. Em hospedagem, configure o mesmo endpoint no proxy da aplicação. Sem acesso ao backend, o cenário de referência embarcado continua disponível; novos cálculos exigem conexão.

### Teste offline

1. `npm run build && npm run preview` e abra http://localhost:4173 no Chrome.
2. Navegue pelo Início e abra o Mapa uma vez (o service worker guarda o app, o código do mapa e a fonte).
3. No DevTools, aba **Network**, marque **Offline** (ou ligue o modo avião no celular) e recarregue.
4. O app abre normalmente, com a faixa "Sem internet · mostrando dados de 14h32". Alerta, abrigos, contatos (199 e 193) e lista do mapa continuam disponíveis. O mapa mostra um fundo simplificado (lagoa, canal e bairros) quando os tiles do OpenStreetMap não carregam.
5. Faça um pedido de laudo: ele aparece como "Pedido salvo no celular" e, em Meus pedidos, "Na fila".
6. Desmarque **Offline**: o pedido é enviado sozinho e o app avisa "A internet voltou. Seu pedido foi enviado."

## O que está pronto

| Tela | O que faz |
|---|---|
| A01 Início | Cartão do alerta (faixa com cor + ícone + texto do nível), previsão, lista de ações, botão 199 no topo, navegação inferior. Alerta novo é anunciado uma vez ao leitor de tela. |
| A02 Detalhe do alerta | Fonte, risco, local e horário, "O que fazer agora", "A Defesa Civil está de plantão", **Avisar a família** (Web Share API; sem ela copia o texto; sem cópia abre o WhatsApp), **Aviso oficial** (mesmo texto do SMS 40199), abrigo mais próximo com espaço para foto, capacidade e vagas livres, "Como chegar", botões fixos 199 e 193 (`tel:`). |
| A03 Mapa | Leaflet com áreas de risco, abrigos, simulação de inundação e ventos fortes. A simulação mostra a mancha de água, estimativas por área e vias afetadas no cenário. |
| A04 Relatar | Explica o relato pelo WhatsApp e abre `https://wa.me/` com o número de `WHATSAPP_DEFESA_CIVIL`. |
| A05–A07 Pedir laudo | 3 etapas com validação acessível (CPF com dígito verificador, CEP, celular com DDD), erros em texto perto do campo, foco no primeiro erro, rascunho salvo a cada alteração, "Usar minha localização", até 3 fotos comprimidas no aparelho, revisão com "Alterar" e declaração obrigatória. |
| A08 Pedido enviado | Protocolo gerado no aparelho (`PRT-2026-0412`, `0413`…). Sem internet: "Pedido salvo no celular" com protocolo provisório. |
| A09 Meus pedidos | Linha do tempo (recebido, em análise, vistoria, laudo) lida dos pedidos salvos, estado da fila, "Enviar agora", pedidos anteriores. |
| A10 Entrar com gov.br | Login **simulado** com usuário de exemplo; mostra a conta e permite sair. |
| A11 Cadastro Único | Consentimento explícito (desmarcado por padrão), salvo no aparelho, com opção de cancelar. |

Em **Mapa → Simulação**, o app usa o cenário padrão do motor NEXO exportado para `src/dados/cenario-pelotas.json`. O arquivo fica disponível offline. O comando `python -m scripts.exportar_cenario_mobile`, executado na raiz com as dependências de `scripts/requirements-pelotas.txt`, gera uma nova cópia dos resultados.

## Onde está cada coisa

```
src/
  api.ts            funções do backend (buscarAlertas, buscarAbrigos, buscarPrevisao, buscarMapa, enviarPedido), hoje simuladas
  dados.ts          cache local dos dados públicos e atualização quando há internet
  pedidos.ts        rascunho, protocolo local e fila offline dos pedidos de laudo
  sessao.ts         login gov.br simulado e consentimento do Cadastro Único
  config.ts         WHATSAPP_DEFESA_CIVIL, telefones, ponto padrão do mapa
  dados/exemplo.ts  dados de exemplo (alerta, previsão, abrigos, áreas, pedido anterior)
  screens/          uma tela por arquivo (Laudo.tsx tem A05 a A08; Conta.tsx tem A10 e A11)
  components/       cabeçalhos, navegação, nível de alerta, campo de formulário, avisos
  estilos.css       tokens do design.md e componentes
scripts/            verificação opcional com Playwright e axe-core
```

## O que ficou simulado ou pendente

- **Backend:** `src/api.ts` usa os dados de `src/dados/exemplo.ts`. Para ligar a API real, defina `VITE_API_URL` e ajuste o corpo de cada função (as views `publico.alertas`, `publico.abrigos` e `publico.areas` de `database/` são a fonte prevista). O banco usa os níveis `alerta` e `emergencia`; `nivelDoBanco()` converte para `severo` e `extremo`.
- **WhatsApp:** `WHATSAPP_DEFESA_CIVIL = ''` em `src/config.ts` (TODO). Enquanto estiver vazio, o botão explica que o número não foi configurado e indica o 199.
- **Login gov.br:** simulado em `entrarComGovBrSimulado()` (`src/sessao.ts`), com os passos da integração oficial (OpenID Connect com PKCE, troca do código no backend) descritos no comentário.
- **Cadastro Único:** o consentimento fica só no aparelho; precisa ir para o servidor antes de qualquer consulta. O link "Veja como se inscrever no CRAS" precisa ser confirmado pela Prefeitura.
- **Foto do abrigo:** espaço reservado (campo `foto` do abrigo). Falta a foto real com autorização de uso.
- **Dados de exemplo:** coordenadas, áreas de alagamento, faixa de vento e endereços dos abrigos são aproximados e precisam ser validados com a Defesa Civil.
- **Armazenamento:** pedidos e fotos ficam no `localStorage` (até 3 fotos de ~100 kB por pedido). Se o espaço acabar, o pedido é salvo sem as fotos. Para muitos pedidos, trocar por IndexedDB.
- Ainda não há tema escuro, alto contraste, VLibras nem a tela "Receba por SMS (40199)" do `design.md`.

## Tamanho do build

`npm run build` (Vite 7, gzip medido pelo Vite) passa sem erros e sem avisos do TypeScript:

| Arquivo | Tamanho | gzip | Quando carrega |
|---|---|---|---|
| JS principal (`index-*.js`: Preact, telas, ícones) | 85,8 kB | **28,4 kB** | Sempre |
| CSS principal (`index-*.css`) | 21,5 kB | **4,7 kB** | Sempre |
| JS do mapa (`MapaLeaflet-*.js`: Leaflet) | 153,9 kB | 45,2 kB | Só ao abrir o Mapa |
| CSS do mapa (`MapaLeaflet-*.css`) | 15,6 kB | 6,5 kB | Só ao abrir o Mapa |
| Registro do service worker + workbox-window | 6,6 kB | 2,8 kB | Depois de abrir |
| Fonte Atkinson Hyperlegible Next (400, 600, 700, woff2) | 37,5 kB | (já comprimida) | Sempre |

Primeira abertura: cerca de **34 kB gzip** de HTML, JS e CSS, mais a fonte (o registro do service worker vem logo depois). O service worker guarda 22 arquivos (cerca de 350 kB) para uso sem internet.

## Verificação

Feita em 12/12/2026 com Chromium headless (Playwright) em 390 × 844:

- Capturas de A01, A02, A03 (três camadas), A04, A05 a A11 comparadas com `design/telas/png/`. Diferenças intencionais: formulário começa vazio (no canvas aparece preenchido), consentimentos começam desmarcados (LGPD), A05 tem os campos "Rua e número" e "Bairro" (a revisão do A07 mostra o endereço completo), A03 lista o quarto abrigo que aparece no mapa do canvas.
- `axe-core` (WCAG 2.0/2.1/2.2 A e AA e boas práticas): **nenhuma violação** em Início, Alerta, Mapa (3 camadas), Relatar, Pedir laudo 1 e 2, Meus pedidos e Entrar, incluindo contraste.
- Ordem de tabulação do Início: pular para o conteúdo, 199, cartão do alerta, itens da lista, navegação inferior. O foco vai para o título a cada troca de tela; o anel de foco é amarelo `#F7C948` com contorno azul.
- Fluxo sem internet: app recarrega offline pelo service worker (fonte e mapa incluídos), pedido fica na fila e é enviado quando a conexão volta.

Para repetir (precisa de `playwright` e `axe-core`, que não são dependências do app):

```bash
npm run build && npm run preview &
node scripts/capturas.mjs http://localhost:4173 capturas
AXE_PATH=caminho/para/axe.min.js node scripts/acessibilidade.mjs http://localhost:4173
```

Neste ambiente os tiles do OpenStreetMap não carregam (rede restrita); as capturas do mapa mostram o fundo simplificado usado sem internet.
