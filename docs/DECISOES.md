# NEXO · Registro de decisões

> Todas as escolhas de produto, design e tecnologia feitas até 12/12/2026 (Hackapel 2026, equipe Ace), com as opções que foram consideradas e o motivo de cada escolha.
> Cada decisão tem um status: **Decidido**, **Proposto** (precisa de validação do time ou da Defesa Civil) ou **Descartado**.

Documentos relacionados: [`design.md`](../design.md) · [`docs/plano-de-telas.md`](plano-de-telas.md) · [`docs/comunicacao-calma.md`](comunicacao-calma.md) · [`docs/HANDOFF.md`](HANDOFF.md) · [`mobile/DECISAO-STACK.md`](../mobile/DECISAO-STACK.md)

## Índice

**Produto e escopo:** D01 a D07
**Design visual:** D08 a D14
**Comunicação e tom:** D15 a D17
**Telas e fluxos:** D18 a D24
**Dados, privacidade e integrações:** D25 a D29
**Tecnologia:** D30 a D35
**Processo e ferramentas:** D36 a D40
**Decisões em aberto:** seção final

---

## Produto e escopo

### D01 · O que é o NEXO
- **Opções:** só um app para a população · só um sistema para a Defesa Civil · os dois.
- **Escolha:** sistema web para a administração da Defesa Civil de Pelotas, mais uma parte pública (app) para a população.
- **Por quê:** o desafio pede prevenção, mitigação e transparência. Quem coordena a resposta é a Defesa Civil, e a população precisa de informação e de um canal para pedidos.
- **Status:** Decidido.

### D02 · Dois tipos de desastre
- **Opções:** tratar tudo como "ocorrência" · separar por tipo.
- **Escolha:** **desastres naturais** (enchente, ciclone, tempestade, vendaval, granizo) e **desastres individuais** (risco de desabamento, ocupação irregular, incêndio, árvore com risco de queda).
- **Por quê:** os naturais atingem muitas famílias de uma vez e pedem logística em massa. Os individuais são isolados, viram protocolo e envolvem vários órgãos. Os fluxos de trabalho são diferentes.
- **Status:** Decidido. É a estrutura do menu do sistema web.

### D03 · Fases dos desastres naturais
- **Escolha:** **Antes** (informação pública, predição, mapa), **Durante** (alertas, relatos) e **Depois** (entregas de recursos, mapeamento de danos).
- **Por quê:** a modelagem da equipe já estava organizada assim.
- **Status:** Decidido.

### D04 · Onde a população relata perdas
- **Opções:** formulário próprio no app · chatbot da Defesa Civil no WhatsApp.
- **Escolha:** **WhatsApp**. O NEXO importa os dados que o chatbot já coleta (localização, pessoas na família, vulnerabilidade, CPF, nome, contato e fotos). A tela A04 só explica o que ter em mãos e abre o WhatsApp.
- **Por quê:** o chatbot já existe e já é o canal principal com a população. Um segundo formulário duplicaria dados e confundiria as pessoas.
- **Histórico:** a primeira versão tinha um formulário "Relatar situação" no app. Ele foi removido quando o escopo foi definido.
- **Status:** Decidido.

### D05 · Doações da população no app
- **Opções:** tela de doação no app · só a gestão de materiais no sistema web.
- **Escolha:** **sem tela de doação no app**. O "Depois" trata da coordenação de entregas (equipes, órgãos, fornecedores, banco de materiais) dentro do sistema web.
- **Por quê:** o escopo definido pela equipe não inclui doação pelo app; o foco é a logística da Defesa Civil.
- **Histórico:** a primeira versão tinha a tela "Doar", removida na reestruturação.
- **Status:** Decidido. Transparência pública dos recursos fica como próxima etapa.

### D06 · Pedido de laudo pela população
- **Escolha:** a população pode pedir um laudo que comprova moradia em área de risco ou irregular, para entrar em programas habitacionais. O pedido vira um protocolo de desastre individual.
- **Status:** Decidido.

### D07 · Cruzamento com o Cadastro Único
- **Escolha:** os relatos e pedidos são cruzados com o CadÚnico para dar prioridade a famílias em situação de vulnerabilidade.
- **Status:** Decidido. A forma de acesso ao CadÚnico depende de acordo com os órgãos responsáveis (ver decisões em aberto).

---

## Design visual

### D08 · Direção visual
- **Opções:** vibrante, com cara de startup · Padrão Digital de Governo (gov.br) puro · institucional sóbrio próprio, compatível com o gov.br.
- **Escolha:** **institucional sóbrio**: fundo claro, azul como cor da marca e cores fortes reservadas só para os níveis de alerta.
- **Por quê:** é um serviço público e precisa passar confiança. Se tudo for colorido, o alerta não se destaca.
- **Status:** Decidido.

### D09 · Fonte
- **Opções:** Rawline (padrão gov.br) · Inter · Atkinson Hyperlegible Next.
- **Escolha:** **Atkinson Hyperlegible Next**, empacotada no app.
- **Por quê:** foi desenhada pelo Braille Institute para baixa visão, é livre e tem letras que não se confundem (I, l, 1 e 0, O). A Rawline não está no Google Fonts.
- **Plano B:** se a Prefeitura exigir o padrão gov.br, trocar por Rawline sem mudar a escala tipográfica.
- **Status:** Decidido.

### D10 · Paleta e contraste
- **Escolha:** azul 900 `#0A2E5C`, azul 700 `#0B4F9C` (primária), tinta `#14202E`, texto secundário `#4A5565`, borda de controle `#8A94A3`, foco `#F7C948`.
- **Por quê:** o contraste de cada combinação foi calculado pela fórmula da WCAG. Por exemplo, o azul 700 sobre branco dá 8,0:1 e o texto secundário dá 7,6:1. A tabela completa está no `design.md`.
- **Status:** Decidido.

### D11 · Níveis de alerta
- **Opções:** 3 níveis (verde, amarelo, vermelho) · 4 níveis com nomes próprios.
- **Escolha:** **4 níveis: Informativo, Atenção, Severo e Extremo.** Cada um tem cor, forma de ícone (círculo, triângulo, losango, octógono) e nome escrito.
- **Por quê:** "severo" e "extremo" são os termos que a população já recebe da Defesa Civil no alerta por celular. A forma do ícone e o texto garantem que o nível não dependa só da cor. O amarelo nunca leva texto branco.
- **Status:** Decidido. O banco de dados usa `alerta` e `emergencia`, e o app converte esses valores para `severo` e `extremo`.

### D12 · Fases como etiquetas
- **Escolha:** Antes, Durante e Depois aparecem como etiquetas pequenas (azul, laranja e verde claros), nunca como fundos grandes.
- **Por quê:** não competir com as cores dos alertas.
- **Status:** Decidido.

### D13 · Ícones
- **Opções:** Material Icons · Lucide · ícones próprios.
- **Escolha:** **Lucide**, com traço de 2 px, sempre com texto ao lado nas ações importantes. Nunca emoji.
- **Status:** Decidido.

### D14 · Evitar "cara de IA"
- **Contexto:** a primeira versão tinha padrões genéricos. Foi revisada com a skill pública *impeccable*.
- **Escolha:** sem rótulo pequeno em caixa alta acima dos títulos, sem grade de cartões iguais como atalhos, sem cartões soltos de "número grande", sem selos em caixa alta, sem fonte monoespaçada decorativa, sem gradiente e sem barra colorida num lado só do cartão.
- **No lugar:** títulos que dizem o fato, listas de ações, uma faixa única de indicadores e texto normal com ícone.
- **Status:** Decidido. A regra está na seção "Padrões a evitar" do `design.md`.

---

## Comunicação e tom

### D15 · Acalmar sem esconder o risco
- **Opções:** tela de alerta toda na cor do nível · cor só na faixa do nível e o corpo em fundo neutro.
- **Escolha:** **cor só na faixa**, numa ordem fixa: fonte → risco → local e horário → "O que fazer agora" (3 ações) → "A Defesa Civil está de plantão" → próxima atualização.
- **Por quê, com base em pesquisa:**
  - Avisar não causa pânico (Mileti & Peek, 2000).
  - Risco sem uma ação possível gera negação (Witte & Allen, 2000).
  - Cor e ícones ajudam pouco quando o texto é bom (BNHCRC, 2.482 participantes).
  - Segurança, calma, conexão e esperança ajudam depois do desastre (Hobfoll et al., 2007).
- **Status:** Decidido. Os detalhes e as fontes estão em `docs/comunicacao-calma.md`.

### D16 · Botões de emergência 199 e 193
- **Opções:** vermelho com borda · azul institucional, grande e fixo.
- **Escolha:** **azul institucional**, com o número grande, o nome do serviço e um ícone de telefone, sob a pergunta "Precisa de ajuda agora?".
- **Por quê:** o vermelho reforçava o alarme. O objetivo é que os botões estejam sempre à mão sem assustar.
- **Status:** Decidido.

### D17 · Texto dos alertas
- **Escolha:**
  - A mesma estrutura em todos os canais (app, WhatsApp e SMS de até 160 caracteres), gerada por um único formulário (W03).
  - Linguagem simples e imperativa.
  - Sempre com horário e fonte.
  - Nada de "não se preocupe" e nada de exagero.
- **Status:** Decidido.

---

## Telas e fluxos

### D18 · Mapa com modos e lista equivalente
- **Escolha:**
  - No app: modos Abrigos, Alagamento e Ventos fortes, mais o marcador "Você está aqui".
  - No sistema web: também Relatos do WhatsApp e Danos.
  - Todo mapa tem uma lista com as mesmas informações.
- **Por quê:** a lista garante acessibilidade (leitor de tela e teclado) e funciona sem internet. O "Você está aqui" ajuda a pessoa a perceber que o risco é com ela.
- **Status:** Decidido.

### D19 · Hachura e pontilhado nas áreas de risco
- **Escolha:** risco alto com hachura laranja e risco médio com pontilhado amarelo.
- **Por quê:** diferenciar os níveis também pelo padrão, não só pela cor.
- **Status:** Decidido.

### D20 · Pedido de laudo em etapas
- **Opções:** formulário único · 3 etapas com revisão.
- **Escolha:** **3 etapas** (situação e endereço → dados e fotos → revisão), com rascunho salvo a cada etapa.
- **Por quê:** menos carga por tela no celular e a pessoa pode parar e voltar depois.
- **Status:** Decidido.

### D21 · Abrigo mais próximo
- **Escolha:** foto do local, endereço, "15 min a pé", "Aberto agora", "Aceita animais", capacidade com barra de ocupação e vagas livres, o que o abrigo oferece e o botão "Como chegar".
- **Status:** Decidido. A foto real ainda precisa ser incluída (D40).

### D22 · Atualização da capacidade dos abrigos
- **Opções:** o coordenador do abrigo atualiza por uma tela no celular · por comando no WhatsApp ("OCUPAÇÃO 86") · por ligação ao plantão.
- **Proposta:**
  - O coordenador registra entradas e saídas e o sistema calcula as vagas a partir da capacidade cadastrada.
  - Com mais de 2 h sem atualizar, o app troca o número por "Confirme as vagas pelo 199" e o painel destaca o abrigo.
  - Acima de 90% de ocupação, o abrigo aparece como "Quase lotado".
  - Lotado, ele sai da sugestão de abrigo mais próximo.
- **Status:** Proposto. As telas ainda não foram desenhadas.

### D23 · Login no app
- **Opções:** obrigatório · opcional · sem login.
- **Escolha:** **opcional, com gov.br** (A10). Alertas, mapa e abrigos funcionam sem cadastro.
- **Por quê:** em emergência, exigir login afasta as pessoas. Quem entra ganha dados preenchidos e acompanha seus pedidos em qualquer celular.
- **Status:** Decidido. No app atual o login é simulado.

### D24 · Vínculo com o Cadastro Único
- **Escolha:** uma tela própria de consentimento (A11), que lista o que será consultado, explica o uso dos dados e permite cancelar a autorização. A caixa de autorização começa desmarcada no app implementado. Para quem não tem cadastro, indica o CRAS.
- **Status:** Decidido.

---

## Dados, privacidade e integrações

### D25 · Dados pessoais no sistema web
- **Escolha:** CPF e contato aparecem mascarados por padrão. "Ver dados completos" registra quem acessou.
- **Por quê:** LGPD e minimização de dados.
- **Status:** Decidido.

### D26 · Dados de exemplo
- **Escolha:** os números são fictícios e coerentes entre as telas. Os nomes de bairros, áreas de risco e abrigos vêm das enchentes de 2024 em Pelotas.
- **Status:** Decidido. Os dados precisam ser validados com a Defesa Civil antes do pitch.

### D27 · Número do WhatsApp da Defesa Civil
- **Escolha:** fica como espaço reservado (`[NÚMERO]` nas telas, `WHATSAPP_DEFESA_CIVIL = ''` no código). Sem o número, o botão explica isso e indica o 199.
- **Por quê:** não encontramos o número oficial e não vamos inventar um.
- **Status:** Pendente.

### D28 · Integração com o chatbot do WhatsApp
- **Escolha:** importar os relatos periodicamente e mostrar a hora da última sincronização no sistema web.
- **Status:** Proposto. Depende de saber se o chatbot tem API ou exportação.

### D29 · SMS 40199 e alertas oficiais
- **Escolha:** o app não substitui os canais oficiais. Ele usa o mesmo texto do aviso oficial e tem o botão "Aviso oficial" para a pessoa conferir.
- **Status:** Decidido.

---

## Tecnologia

### D30 · Stack do app da população
- **Opções:** PWA com Vite + Preact + TypeScript · React Native/Expo · Flutter.
- **Escolha:** **PWA com Vite + Preact + TypeScript**, com `vite-plugin-pwa` (Workbox), Leaflet + OpenStreetMap carregado só ao abrir o mapa, `lucide-preact` e a fonte empacotada.
- **Por quê:**
  - Instala pelo QR code, sem loja.
  - É o menor download: cerca de 28 kB de JavaScript inicial comprimido, contra 15 a 40 MB de um instalador nativo.
  - É o mais rápido de fazer, porque as telas já são HTML.
  - O HTML semântico funciona direto com o leitor de tela.
- **Limitações aceitas:**
  - Notificação push fica para depois.
  - No iPhone, é preciso adicionar o app à tela inicial pelo Safari.
  - Se um dia precisar de recursos nativos, dá para empacotar com Capacitor sem reescrever as telas.
- **Status:** Decidido e implementado em `mobile/`. Detalhes em `mobile/DECISAO-STACK.md`.

### D30b · APK para testes
- **Opções:** só PWA (QR code para o site) · APK com Capacitor · reescrever em nativo.
- **Escolha:** **APK com Capacitor 8**, gerado pelo GitHub Actions e publicado numa Release com link fixo (`releases/latest/download/nexo-teste.apk`).
- **Por quê:** o time quer um arquivo para baixar e instalar. O Capacitor reaproveita o mesmo app web, e o build roda no GitHub porque o ambiente de trabalho não tem acesso ao Android SDK. A versão 8 foi escolhida em vez da 9 por usar ferramentas mais testadas (JDK 21, Android Gradle Plugin 8.13, compileSdk 36).
- **Status:** Decidido. APK de depuração, só para testes.

### D31 · Funcionar sem internet
- **Escolha:**
  - Um service worker guarda o app, a fonte e os dados.
  - O app mostra "Sem internet · mostrando dados de 14h32".
  - Os pedidos de laudo ficam numa fila no aparelho e são enviados sozinhos quando a conexão volta.
- **Status:** Decidido e testado de ponta a ponta.

### D32 · Armazenamento no aparelho
- **Opções:** localStorage · IndexedDB.
- **Escolha:** **localStorage** no protótipo, com até 3 fotos comprimidas por pedido. Se o espaço acabar, o pedido é salvo sem as fotos.
- **Status:** Decidido para o protótipo. Trocar por IndexedDB se houver muitos pedidos.

### D33 · Backend do app
- **Escolha:** um arquivo `src/api.ts` isola o backend. Hoje ele usa dados de exemplo; para ligar a API real basta definir `VITE_API_URL`. A fonte prevista são as views públicas do banco da equipe (`publico.alertas`, `publico.abrigos`, `publico.areas`).
- **Status:** Decidido. A API real está pendente.

### D34 · Login gov.br no código
- **Escolha:** simulado no protótipo. A integração real descrita no código é OpenID Connect com PKCE, com a troca do código feita no backend. O app nunca recebe a senha.
- **Status:** Proposto.

### D35 · Stack do sistema web da Defesa Civil
- **Status:** **Em aberto.** As telas W01 a W08 estão desenhadas, mas a stack ainda não foi escolhida. Reaproveitar Vite + Preact + TypeScript manteria uma só base de conhecimento no time.

---

## Processo e ferramentas

### D36 · Onde ficam as telas
- **Escolha:** o desenho oficial fica no canvas de design da equipe. O repositório guarda imagens PNG no tamanho real e o código das telas em `design/telas/`, para referência.
- **Status:** Decidido. É preciso exportar de novo quando as telas mudarem.

### D37 · Branches
- **Escolha:**
  - `design/telas` para documentos e telas; já foi levada para a `main` por avanço direto, sem alterar o trabalho do banco de dados.
  - `mobile/app` para o app, partindo da `main`.
  - A primeira branch de design (`design/telas-iniciais`) foi criada sem ligação com a `main`, porque o repositório estava vazio, e foi apagada.
- **Status:** Decidido.

### D38 · Revisão automática das telas
- **Opções:**
  - GitHub Action com o Codex comentando cada pull request.
  - Script local chamando o Codex e o agy.
  - Revisor automático do Claude.
- **Escolha:** **nenhuma.** A automação chegou a ser preparada com GitHub Actions e foi removida a pedido da equipe.
- **Status:** Descartado.

### D39 · Pesquisa sobre comunicação calma
- **Escolha:** feita numa conversa separada. Depois, as quatro fontes principais foram abertas e conferidas antes de serem aplicadas nas telas.
- **Status:** Decidido. As fontes conferidas estão marcadas em `docs/comunicacao-calma.md`.

### D40 · Foto do abrigo
- **Opções:** imagem gerada por IA (agy) · foto real.
- **Escolha:** **foto real**, com um espaço reservado no canvas e no app.
- **Por quê:** a geração de imagens do agy não estava disponível nesta sessão. Além disso, uma imagem inventada de um prédio real poderia confundir a população.
- **Status:** Pendente: falta a foto, que precisa ser própria ou ter autorização de uso.

---

## Decisões em aberto

| # | Pergunta | Quem decide | Afeta |
|---|---|---|---|
| A1 | O chatbot do WhatsApp tem API ou exportação? Com que frequência dá para sincronizar? | Defesa Civil | W04, W01, D28 |
| A2 | Qual o número oficial do WhatsApp da Defesa Civil de Pelotas? | Defesa Civil | A04, D27 |
| A3 | Como acessar o Cadastro Único (convênio, API, consulta manual pelo CRAS)? | Prefeitura | W04, A11, D07 |
| A4 | Quais órgãos participam de cada tipo de protocolo individual? | Defesa Civil | W07, W08 |
| A5 | Como é o laudo hoje e quem assina? | Defesa Civil | W08, A08 |
| A6 | Quais sistemas de previsão a equipe já usa? | Defesa Civil | W02 |
| A7 | Como a zona rural é atendida? | Defesa Civil | próximas telas |
| A8 | Qual a stack do sistema web? | Equipe | D35 |
| A9 | Login gov.br real: a Prefeitura já tem credenciais de integração? | Prefeitura | D34 |
| A10 | Fluxo de atualização da ocupação dos abrigos (D22): por tela, WhatsApp ou ambos? | Equipe e Defesa Civil | A02, A03, W01 |
