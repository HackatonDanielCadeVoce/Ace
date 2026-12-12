# NEXO · Design

> **Sistema Integrado de Resiliência Climática de Pelotas**
> Guia de design das duas interfaces do projeto: o **sistema web da Defesa Civil** e o **app da população**.
> Hackapel 2026 · equipe Ace · versão 0.2 (12/12/2026)

Este documento é a referência para quem desenha e para quem implementa as telas. Ele define **como o NEXO se parece, fala e se comporta**. A lista de telas e a ordem em que vamos construí-las estão em [`docs/plano-de-telas.md`](docs/plano-de-telas.md).

---

## 1. O problema que estamos resolvendo

Pergunta do desafio:

> *Como podemos desenvolver soluções tecnológicas que fortaleçam a resiliência de Pelotas diante dos eventos climáticos, promovendo a prevenção, a mitigação de impactos e a transparência na aplicação dos recursos destinados à recuperação?*

O NEXO é um **sistema web para a administração da Defesa Civil de Pelotas**, com uma parte pública (app ou site) para a população. Ele organiza o trabalho em **dois tipos de desastre**:

| Tipo | O que é | Como o NEXO ajuda |
|---|---|---|
| **Desastres naturais** | Enchentes, ciclones, tempestades, vendavais, granizo. Atingem muitas famílias, principalmente as vulneráveis; a perda mais comum é o destelhamento. | **Antes:** informação pública, predição com dados geográficos e meteorológicos, mapa com modos (abrigos, alagamento, ventos fortes). **Durante:** alertas e recebimento dos relatos do WhatsApp. **Depois:** coordenação das entregas de recursos (equipes, órgãos, fornecedores, banco de materiais) e mapeamento dos danos para os próximos eventos. |
| **Desastres individuais** | Situações isoladas: moradia com risco de desabamento ou em local irregular, incêndio, árvore com risco de queda. | Protocolos com os vários órgãos envolvidos, prazos e andamento. A população pode **pedir laudo** que comprova que mora em área de risco ou irregular, para programas habitacionais. |

O **relato de perdas já é feito pelo chatbot da Defesa Civil no WhatsApp**. O NEXO importa esses dados (localização, pessoas na família, vulnerabilidade, CPF, nome, contato e fotos), **cruza com o CadÚnico** e centraliza tudo para a administração e para a predição. O app não duplica esse formulário: ele leva a pessoa ao WhatsApp.

Restrições que vieram da conversa com a equipe e que o design precisa respeitar:

- **O WhatsApp é o principal canal** com a população, inclusive para relatar perdas; o **SMS é obrigação oficial**. O app não substitui esses canais: ele os complementa.
- **Pode faltar energia e internet** durante o evento. Toda tela crítica precisa funcionar com a última informação salva.
- **A zona rural é mais difícil de alcançar**: comunicação, entrega e logística são mais lentas.
- **O tom deve acalmar, não assustar.** Informar a previsão do clima também é uma forma de reduzir o pânico.
- Hoje **não existe memória histórica** organizada dos desastres. O NEXO passa a guardar esse histórico.

---

## 2. Princípios de design

1. **Clareza antes de tudo.** Em uma emergência a pessoa lê em segundos, com pressa, às vezes no escuro e com pouca bateria. Uma ação principal por tela, frases curtas, nada decorativo.
2. **Nunca só a cor.** Todo estado (nível de alerta, status, fase) é comunicado por **cor + ícone + texto**. Isso vale para daltônicos, telas de baixa qualidade e impressão em preto e branco.
3. **Funciona sem internet.** Toda informação mostra **de quando ela é** ("Atualizado às 14h32"). O que a pessoa envia sem conexão fica em fila e é enviado depois, com aviso visível.
4. **Confiança institucional.** É um serviço público: visual sóbrio, fonte oficial sempre citada (Defesa Civil de Pelotas, INMET, etc.), sem jargão de marketing, sem gamificação.
5. **Transparência por padrão.** Cada recurso, entrega e protocolo pode ser rastreado da origem ao destino. A interface mostra o caminho em vez de só o total.
6. **Inclusão real.** Projetamos para pessoas idosas, com baixa visão, baixa escolaridade, sem dados móveis, na zona rural e para quem usa leitor de tela.

---

## 3. Públicos e contextos

| Público | Interface | Contexto típico | O que mais importa |
|---|---|---|---|
| Coordenação da Defesa Civil | Web | Sala de operação, monitor grande, várias abas abertas, pressão de tempo | Visão geral, decisão rápida, disparo seguro de alertas |
| Equipes operacionais | Web (e celular) | Em campo ou na base | Fila de tarefas, mapa, status atualizado |
| Gestão e controle | Web | Escritório, depois do evento | Relatórios, rastreabilidade, prestação de contas |
| População em área de risco | Mobile | Celular simples, rede instável, estresse | "Estou em risco? O que eu faço? Para onde vou?" |
| Famílias atingidas | WhatsApp e mobile | Depois do evento, casa danificada | Relatar a perda pelo WhatsApp, acompanhar o atendimento |
| Moradores em área de risco ou irregular | Mobile | Querem entrar em programa habitacional | Pedir laudo e acompanhar o protocolo |
| Equipes de entrega | Web e celular | Na rua, com carga | Rota, contato do receptor, confirmar entrega |

---

## 4. Acessibilidade

**Meta: WCAG 2.2 nível AA** nas duas interfaces. É também o caminho exigido para serviços públicos digitais no Brasil (Lei Brasileira de Inclusão, Lei 13.146/2015, art. 63, e o eMAG, que hoje adota a WCAG como modelo).

### Regras obrigatórias

| Tema | Regra |
|---|---|
| Contraste | Texto ≥ **4,5:1**; texto grande (≥ 24 px, ou ≥ 18,7 px em negrito) e componentes de interface ≥ **3:1**. Todas as combinações da paleta abaixo já foram medidas. |
| Cor | Nunca o único meio de informação. Nível de alerta = cor + ícone + rótulo escrito. Gráficos usam rótulos diretos ou padrões. |
| Tamanho de texto | Corpo mínimo **16 px** no web e **17 px** no mobile. Texto de alerta no mobile ≥ **20 px**. Nada abaixo de 13 px, nem legendas. |
| Zoom | Layout sem quebra até **200 %** de zoom e com a fonte do sistema aumentada (iOS Dynamic Type / Android Font Scale). Sem altura fixa em caixas de texto. |
| Alvos de toque | Mínimo **48 × 48 px** no mobile e 44 × 44 px no web, com 8 px entre alvos. |
| Foco | Foco sempre visível: anel de **3 px** em amarelo `#F7C948` com contorno escuro (funciona em fundo claro e escuro). Ordem de tabulação segue a ordem visual. |
| Teclado | Tudo operável por teclado no web, inclusive o mapa (lista equivalente ao lado) e o disparo de alerta. Atalhos nunca são o único caminho. |
| Leitor de tela | HTML semântico (`button`, `a`, `label`, `table`, landmarks). Ícone sozinho sempre com `aria-label`. Alertas novos anunciados com `role="alert"`; atualizações de status com `aria-live="polite"`. |
| Mapas | Todo mapa tem uma **lista equivalente** (abrigos, áreas, ocorrências) com os mesmos dados, ordenável e navegável por teclado. |
| Movimento | Sem animação piscante. Respeitar `prefers-reduced-motion`. Nada pisca mais de 3 vezes por segundo. |
| Formulários | Rótulo visível sempre (placeholder não é rótulo). Erro descrito em texto, perto do campo, com instrução de correção. Rascunho salvo automaticamente. |
| Tempo | Nenhuma ação com tempo limite, exceto a confirmação de disparo, que pode ser estendida. |
| Linguagem | Português simples, frases de até cerca de 20 palavras, voz ativa, sem siglas sem explicação. |
| Libras | Prever integração com o **VLibras** (widget gratuito do governo federal) no web público e conteúdos de preparação em vídeo com Libras. |
| Tema | Suporte a **alto contraste** e a modo escuro no mobile (economiza bateria em tela OLED quando falta energia). |

---

## 5. Fundamentos visuais

### 5.1 Tom

**Institucional sóbrio.** Fundo claro, azul institucional como cor de marca, cores fortes reservadas **só** para os níveis de alerta. Se tudo é colorido, o alerta não se destaca.

### 5.2 Cores

Contraste medido com a fórmula da WCAG 2.x.

#### Marca e neutros

| Token | Hex | Uso | Contraste |
|---|---|---|---|
| `--azul-900` | `#0A2E5C` | Cabeçalho, barra lateral, títulos fortes | 13,5:1 com branco |
| `--azul-700` | `#0B4F9C` | **Cor primária**: botões, links, seleção | 8,0:1 com branco |
| `--azul-100` | `#E8F0FA` | Fundo de destaque informativo, item selecionado | azul-700 sobre ele: 7,0:1 |
| `--tinta` | `#14202E` | Texto principal | 16,5:1 com branco |
| `--texto-2` | `#4A5565` | Texto secundário | 7,6:1 com branco · 6,9:1 com `--superficie` |
| `--texto-3` | `#5F6B7A` | Legendas, metadados (menor contraste permitido) | 5,4:1 com branco |
| `--borda-forte` | `#8A94A3` | Borda de campos e controles | 3,1:1 com branco |
| `--borda` | `#D5DBE3` | Divisórias (decorativas) | n/a |
| `--superficie` | `#F3F5F8` | Fundo de página | n/a |
| `--branco` | `#FFFFFF` | Cartões, campos | n/a |
| `--foco` | `#F7C948` | Anel de foco | 8,6:1 com azul-900 |

#### Níveis de alerta (reservados)

Os nomes seguem a linguagem que a população já recebe da Defesa Civil: o sistema Defesa Civil Alerta (cell broadcast) usa os níveis **severo** e **extremo**.

| Nível | Fundo | Texto sobre o fundo | Ícone | Quando |
|---|---|---|---|---|
| **1 · Informativo** | `#E8F0FA` | `#0B4F9C` (7,0:1) | círculo com "i" | Previsão, orientação, aviso sem risco imediato |
| **2 · Atenção** | `#F7C948` | `#14202E` (10,5:1) | triângulo com "!" | Risco possível nas próximas horas, fique atento |
| **3 · Severo** | `#B34700` | `#FFFFFF` (5,5:1) | losango com "!" | Risco provável, prepare-se para sair |
| **4 · Extremo** | `#A1140F` | `#FFFFFF` (8,0:1) | octógono com "!" | Saia agora / procure abrigo |

- Cada nível tem **forma de ícone diferente**, além da cor, e o rótulo é sempre escrito ("Alerta severo").
- O amarelo nunca leva texto branco.
- Nas telas, o nível aparece **sempre no mesmo lugar** (topo) e com a mesma estrutura de mensagem (seção 7).

#### Fases (Antes · Durante · Depois)

Usadas em etiquetas e na navegação, nunca em fundos grandes, para não competir com os alertas.

| Fase | Texto | Fundo |
|---|---|---|
| Antes | `#0B4F9C` | `#E8F0FA` |
| Durante | `#8A3B00` | `#FDF0E4` |
| Depois | `#1B6B3A` | `#E7F4EC` |

#### Status de sistema

| Status | Cor | Uso |
|---|---|---|
| Sucesso / concluído | `#1B6B3A` (6,5:1 com branco) | Entrega confirmada, envio feito |
| Erro | `#A1140F` | Erro de formulário, falha de envio |
| Pendente / offline | `#4A5565` + ícone de nuvem cortada | Item na fila de envio |

### 5.3 Tipografia

**Atkinson Hyperlegible Next**, fonte livre (SIL OFL) desenhada pelo Braille Institute para pessoas com baixa visão: letras como `I l 1` e `0 O` são bem diferentes entre si. Disponível no Google Fonts.

- Pesos: 400 (texto), 600 (rótulos, botões), 700 (títulos).
- Fallback: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- Se a Prefeitura exigir o padrão gov.br, trocar por **Rawline**, a fonte do Padrão Digital de Governo, sem mudar a escala abaixo.

| Token | Web | Mobile | Altura de linha | Uso |
|---|---|---|---|---|
| `display` | 40 px / 700 | 32 px / 700 | 1,15 | Número grande, título do alerta |
| `h1` | 32 px / 700 | 26 px / 700 | 1,2 | Título da tela |
| `h2` | 24 px / 700 | 22 px / 700 | 1,25 | Seção |
| `h3` | 20 px / 600 | 19 px / 600 | 1,3 | Cartão |
| `corpo` | 16 px / 400 | 17 px / 400 | 1,5 | Texto |
| `corpo-forte` | 16 px / 600 | 17 px / 600 | 1,5 | Ênfase, botões |
| `legenda` | 14 px / 400 | 15 px / 400 | 1,4 | Metadados, horário |
| `micro` | 13 px / 600 | 13 px / 600 | 1,3 | Contadores e selos curtos (nunca em caixa alta) |

Números em tabelas e indicadores usam `font-variant-numeric: tabular-nums`.

### 5.4 Espaçamento, grid e forma

- **Base 8 px**: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64.
- **Web:** largura útil máxima de 1440 px; barra lateral de 248 px; grid de 12 colunas com gutter de 24 px; margem de 32 px.
- **Mobile:** margem lateral de 20 px; uma coluna; barra de navegação inferior com 4 itens.
- **Breakpoints:** 0 a 599 (celular) · 600 a 1023 (tablet) · 1024 a 1439 (notebook) · 1440 ou mais (sala de operação).
- **Raio:** 8 px em cartões e campos, 6 px em botões, 999 px só em etiquetas (chips).
- **Sombra:** quase nenhuma. Cartões usam borda `--borda` de 1 px. Sombra só em elementos flutuantes (menus, modais): `0 8px 24px rgba(10,46,92,.16)`.

### 5.5 Ícones

- **[Lucide](https://lucide.dev)** (licença ISC): traço de 2 px, cantos arredondados, consistente com a fonte.
- Tamanhos: 20 px (inline), 24 px (botões e navegação), 32 px (estado vazio).
- Ícone nunca aparece sozinho em ação importante. Exceção: barra de ferramentas do mapa, sempre com `aria-label` e dica de ferramenta.
- Sem emoji na interface.

### 5.6 Movimento

- Transições de 150 a 200 ms, só para dar continuidade (abrir painel, trocar aba).
- Alerta novo: entrada única, sem pulsar em loop.
- `prefers-reduced-motion: reduce` desliga tudo que não é essencial.

---

## 6. Componentes

Especificação mínima de cada componente. A implementação deve seguir estes nomes.

### Ações

| Componente | Variações | Notas |
|---|---|---|
| **Botão** | `primario` (azul-700), `secundario` (borda azul-700, fundo branco), `perigo` (vermelho, só para disparo e exclusão), `fantasma` (texto) | Altura de 48 px no mobile e 40 px no web. Texto é verbo + objeto ("Enviar alerta", não "OK"). No máximo 1 primário por área. |
| **Botão de ligação** | Ícone de telefone + número grande | Para 199 (Defesa Civil), 193 (Bombeiros), 192 (SAMU), 190 (Brigada Militar). Abre o discador (`tel:`). |
| **Link** | Sublinhado sempre | Cor azul-700; visitado não muda de cor. |

### Comunicação

| Componente | Notas |
|---|---|
| **Faixa de alerta** (topo do app e do painel) | Só a faixa do nível leva a cor forte (ícone de forma própria + nível escrito + fonte). Título, horário e área ficam embaixo, em fundo neutro. Toque abre o detalhe. `role="alert"` quando surge. |
| **Cartão de alerta** | Estrutura fixa da seção 7. |
| **Indicador de conexão** | "Sem internet · mostrando dados de 14h32". Fixo abaixo do cabeçalho enquanto estiver offline. |
| **Fila de envio** | "2 relatos aguardando conexão". Mostra cada item com status: na fila, enviando, enviado. |
| **Aviso (toast)** | Confirmações curtas, ficam ao menos 6 s e podem ser fechadas. Nunca usado para erro crítico. |
| **Estado vazio** | Ícone de 32 px, frase do que significa e próxima ação. Ex.: "Nenhum alerta para a sua região agora." |

### Dados

| Componente | Notas |
|---|---|
| **Indicador (KPI)** | Rótulo, número grande com `tabular-nums`, variação com seta e texto ("+12 desde 12h"), horário da última atualização. |
| **Etiqueta (chip)** | Fase, status, nível. Sempre com texto; ícone opcional. |
| **Tabela** | Cabeçalho fixo, linhas de 48 px, zebra suave, ordenação por coluna com `aria-sort`, filtros acima. Em telas estreitas vira lista de cartões. |
| **Mapa** | Legenda sempre visível, camadas ligáveis, controles de zoom com rótulo, lista equivalente ao lado (seção 4). Áreas de risco usam **cor + hachura** por nível. |
| **Linha do tempo (rastreabilidade)** | Passos verticais: origem, recebimento, armazenagem, entrega, comprovação. Cada passo com data, responsável e anexo. |

### Entrada

| Componente | Notas |
|---|---|
| **Campo de texto** | Rótulo acima, ajuda abaixo, erro em vermelho com ícone e texto. Altura de 48 px. |
| **Seleção por cartões** | Para escolhas com poucas opções (situação da moradia, tipo de protocolo): cartões grandes com ícone e texto em vez de lista suspensa. |
| **Contador (stepper)** | Número de pessoas na casa, quantidades de material na entrega. Botões − e + de 48 px. |
| **Anexo de fotos** | Câmera ou galeria; compressão no aparelho; funciona offline (vai para a fila). |
| **Localização** | "Usar minha localização" + digitar endereço ou CEP. Nunca obrigar o GPS. |
| **Formulário em etapas** | Indicador "Etapa 2 de 4", botão Voltar sempre disponível, rascunho salvo a cada etapa. |

### Navegação

| Interface | Padrão |
|---|---|
| **Mobile** | Barra inferior com 4 itens, sempre com ícone + texto: **Início · Mapa · Ajudar · Perfil**. A faixa de alerta fica acima de tudo. |
| **Web** | Barra lateral azul-900 agrupada por fase (Visão geral · Antes · Durante · Depois · Administração). Cabeçalho com busca, status do sistema e usuário. |

---

### Padrões a evitar (cara de "feito por IA")

Revisão feita com a skill pública *impeccable*. Estes padrões deixam a interface genérica e menos confiável:

| Evite | Use no lugar |
|---|---|
| Rótulo pequeno em caixa alta acima do título ("SUA SITUAÇÃO") | O próprio título dizendo o fato: "Sua casa fica numa área de risco" |
| Grade de cartões iguais com ícone + texto como atalhos | Lista de ações com linha, descrição curta e seta |
| Cartões de "número grande + rótulo" soltos (KPI) | Uma faixa única de situação, com divisórias, ou o número dentro da frase |
| Selos em caixa alta ("URGENTE", "EM ROTA") | Texto normal com ícone: "Urgente", "Em rota" |
| Fonte monoespaçada para parecer técnico | Mesma fonte da interface; mono só para código |
| Gradientes, brilho, vidro, sombra colorida | Fundo liso, borda de 1 px |
| Barra colorida só de um lado do cartão | Borda completa, fundo tingido ou ícone |
| Emoji como ícone | Ícones Lucide com traço de 2 px |

---

## 7. Como escrever um alerta

Todo alerta, em qualquer canal (app, WhatsApp, SMS), segue a mesma ordem. Isso permite que o painel gere as três versões a partir de um único formulário.

1. **Nível**: "Alerta severo"
2. **O que está acontecendo**: "Ventos fortes e granizo"
3. **Onde**: "Toda a cidade. Mais forte na zona sul, no Laranjal e na Colônia Z3"
4. **O que fazer agora** (imperativo, no máximo 3 itens): "Guarde ou amarre objetos soltos do quintal. Fique longe de árvores, postes e fios. Se o telhado for danificado, relate pelo WhatsApp da Defesa Civil."
5. **Até quando**: "Válido até hoje, 12/12, às 22h"
6. **Fonte e horário**: "Defesa Civil de Pelotas · 12/12, 14h32"
7. **Ajuda**: "Emergência: 199 (Defesa Civil) ou 193 (Bombeiros)"

**Versão SMS** (até 160 caracteres, sem acentos opcionais se a operadora exigir):
`DEFESA CIVIL PELOTAS: ALERTA SEVERO. Ventos de ate 90 km/h e granizo hoje ate 22h. Recolha objetos soltos e fique longe de arvores. Emergencia 199`

### Acalmar sem esconder o risco

As regras abaixo vêm de pesquisa sobre alertas e estão detalhadas, com fontes, em [`docs/comunicacao-calma.md`](docs/comunicacao-calma.md):

- Avisar não causa pânico: falar com clareza.
- Todo risco vem com uma ação possível ("O que fazer agora", logo abaixo do título).
- Dizer quem está cuidando ("A Defesa Civil está de plantão") e quando sai a próxima atualização.
- Cor forte só na faixa do nível; o resto da tela em fundo neutro.
- Facilitar a confirmação: mesmo texto do SMS oficial, botão "Aviso oficial" e "Avisar a família".
- Botões de 199 e 193 grandes e fixos, na cor institucional.

### Voz e tom

- **Calmo, direto e concreto.** "Fique longe de árvores, postes e fios" em vez de "Tome cuidado".
- **Sem alarmismo:** evitar "catástrofe", "tragédia", maiúsculas inteiras no app, exclamações em série.
- **Sempre dizer o horário e a fonte.** Combate boatos.
- **Tratar por "você".** Frases curtas. Sem siglas soltas (escrever "Defesa Civil", não "DC").

---

## 8. Offline e baixa conectividade

| Situação | Comportamento |
|---|---|
| Sem internet ao abrir | Mostra o último alerta, abrigos e contatos salvos, com o horário da última atualização. |
| Pedido de laudo sem conexão | Pedido salvo no aparelho, entra na fila e é enviado sozinho quando a conexão voltar. A pessoa vê o status. |
| Rede fraca | Telas leves: mapa só carrega sob demanda; a lista de abrigos funciona sem mapa. Imagens comprimidas antes do envio. |
| Sem dados móveis | Tela "Receba por SMS" explica o cadastro no **40199** (enviar o CEP por SMS, serviço gratuito da Defesa Civil). |
| Bateria baixa | Tema escuro disponível; nenhuma atualização em segundo plano além dos alertas. |
| Web (sala de operação) | Indicador de "última sincronização" no cabeçalho; aviso claro se os dados estiverem atrasados mais de 5 minutos. |

---

## 9. Privacidade (LGPD)

O cadastro de famílias pode envolver dados sensíveis (renda, CadÚnico, saúde, crianças, localização exata).

- Pedir **só o necessário** para o atendimento e explicar o porquê ao lado de cada campo sensível.
- **Consentimento explícito** e separado para compartilhar dados com assistência social.
- No painel, dados pessoais ficam **ocultos por padrão** (nome abreviado, endereço aproximado) e só aparecem para perfis autorizados, com registro de quem acessou.
- No painel público de transparência, **nunca** aparecem dados individuais de famílias atendidas, só valores agregados por região.

---

## 10. Tokens para implementação

Ponto de partida em CSS custom properties, válido para qualquer stack (React, Vue, Flutter via tema, etc.).

```css
:root {
  /* Marca e neutros */
  --azul-900: #0A2E5C;
  --azul-700: #0B4F9C;
  --azul-100: #E8F0FA;
  --tinta: #14202E;
  --texto-2: #4A5565;
  --texto-3: #5F6B7A;
  --borda-forte: #8A94A3;
  --borda: #D5DBE3;
  --superficie: #F3F5F8;
  --branco: #FFFFFF;
  --foco: #F7C948;

  /* Níveis de alerta */
  --alerta-info-bg: #E8F0FA;     --alerta-info-fg: #0B4F9C;
  --alerta-atencao-bg: #F7C948;  --alerta-atencao-fg: #14202E;
  --alerta-severo-bg: #B34700;   --alerta-severo-fg: #FFFFFF;
  --alerta-extremo-bg: #A1140F;  --alerta-extremo-fg: #FFFFFF;

  /* Fases */
  --fase-antes-fg: #0B4F9C;   --fase-antes-bg: #E8F0FA;
  --fase-durante-fg: #8A3B00; --fase-durante-bg: #FDF0E4;
  --fase-depois-fg: #1B6B3A;  --fase-depois-bg: #E7F4EC;

  /* Status */
  --sucesso: #1B6B3A;
  --erro: #A1140F;

  /* Tipografia */
  --fonte: "Atkinson Hyperlegible Next", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;

  /* Espaço */
  --e-1: 4px; --e-2: 8px; --e-3: 12px; --e-4: 16px;
  --e-5: 24px; --e-6: 32px; --e-7: 48px; --e-8: 64px;

  /* Forma */
  --raio: 8px; --raio-botao: 6px; --raio-chip: 999px;
  --sombra-flutuante: 0 8px 24px rgba(10, 46, 92, .16);
}

:focus-visible {
  outline: 3px solid var(--foco);
  outline-offset: 2px;
  box-shadow: 0 0 0 5px var(--azul-900);
}

@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
}
```

Fonte (no `<head>`):

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;600;700&display=swap" rel="stylesheet">
```

> Para o modo offline do app, empacote a fonte junto com o aplicativo em vez de carregá-la do Google Fonts.

---

## 11. Checklist antes de aprovar uma tela

- [ ] Existe **uma** ação principal clara?
- [ ] Todo estado tem cor + ícone + texto?
- [ ] Todos os textos passam em contraste (use só os tokens)?
- [ ] Alvos de toque ≥ 48 px no mobile?
- [ ] A tela funciona sem internet, ou diz claramente que precisa dela?
- [ ] Toda informação crítica mostra horário e fonte?
- [ ] O mapa tem lista equivalente?
- [ ] Funciona com zoom de 200 % e fonte grande do sistema?
- [ ] Foi navegada só com teclado (web) e com leitor de tela (TalkBack/VoiceOver)?
- [ ] O texto está em português simples e sem siglas soltas?
- [ ] Dados pessoais estão ocultos para quem não precisa vê-los?

---

## Referências

- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Padrão Digital de Governo (gov.br Design System): https://dsgov.estaleiro.serpro.gov.br
- eMAG e padrões web em governo: https://www.gov.br/governodigital/pt-br/acessibilidade-e-usuario/acessibilidade-digital
- VLibras: https://vlibras.gov.br
- Alertas da Defesa Civil por SMS (40199): https://www.gov.br/pt-br/servicos/solicitar-cadastro-para-recebimento-de-avisos-e-alertas-de-desastres
- Atkinson Hyperlegible Next: https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next
- Lucide Icons: https://lucide.dev
