# NEXO · Plano de implementação das telas

> Baseado no quadro de discussão da equipe (Excalidraw) e no [`design.md`](../design.md).
> Hackapel 2026 · maratona de 12/12 (sáb., 8h) a 13/12 (dom., 20h).
> Telas P0 já desenhadas no canvas de design da equipe: https://claude.ai/artifact/XWBz4N2HpWZkaGBRUhhnCE (compartilhar com o time pelo próprio canvas).

## 1. Escopo

Duas interfaces sobre a mesma base de dados e o mesmo motor de inteligência territorial:

| Interface | Para quem | Plataforma sugerida |
|---|---|---|
| **Painel NEXO** | Defesa Civil, equipes operacionais, gestão | Web responsivo (desktop primeiro) |
| **App NEXO** | População, famílias atingidas, doadores, voluntários e entregadores | Mobile (PWA instalável, para funcionar offline e sem loja de apps) |

Canais que **não são telas**, mas que as telas alimentam: **WhatsApp** (principal), **SMS** (obrigatório) e push.

### Legenda de prioridade

- **P0**: entra no protótipo do pitch (mockup navegável com QR code no último slide).
- **P1**: desenhar se der tempo na maratona; citar no pitch como próxima etapa.
- **P2**: roadmap pós-hackathon.

---

## 2. Mapa de telas

### 2.1 Painel web da Defesa Civil

| # | Tela | Fase | O que resolve | Prioridade |
|---|---|---|---|---|
| W01 | **Entrada** (login) | n/a | Acesso por perfil (coordenação, operação, gestão, administrador). Preferir login gov.br. | P1 |
| W02 | **Painel operacional** | Todas | Visão única: alertas ativos, mapa da cidade com áreas de risco, relatos chegando, abrigos e ocupação, previsão das próximas 72 h. | **P0** |
| W03 | **Mapa de risco** | Antes | Camadas: áreas de risco de inundação, vulnerabilidade social (CadÚnico), hospitais e escolas, abrigos mapeados, zona rural. Lista equivalente ao lado. | P1 |
| W04 | **Previsão e predição** | Antes | Previsão meteorológica, nível da Lagoa dos Patos e do Canal São Gonçalo, resultado do modelo preditivo por região, com grau de confiança. | P1 |
| W05 | **Novo alerta** | Durante | Formulário único (nível, evento, área no mapa, o que fazer, validade) que gera ao mesmo tempo as versões de app, WhatsApp e SMS, com prévia e confirmação em duas etapas. | **P0** |
| W06 | Histórico de alertas | Durante | Alertas enviados, alcance por canal, edição e encerramento. | P1 |
| W07 | **Relatos da população** | Durante | Fila de triagem dos relatos do app (casa alagada, pessoa ilhada, via bloqueada): prioridade, mapa, atribuição para equipe. | P1 |
| W08 | Famílias cadastradas | Durante / Depois | Busca e detalhe das famílias (pessoas, situação da casa, CadÚnico), com dados sensíveis ocultos por perfil. | P1 |
| W09 | Abrigos | Durante | Ocupação, capacidade, necessidades de cada abrigo (a Prefeitura já tem abrigos mapeados). | P1 |
| W10 | **Necessidades e doações** | Depois | Levantamento automático do que mais falta, por abrigo e região; publica a lista para o app. | P1 |
| W11 | **Doações e entregas** | Depois | Doações recebidas, rastreio da origem até o destino, agenda de coleta e entrega com entregadores, fornecedores e receptores. | **P0** |
| W12 | Mapeamento de danos | Depois | Áreas afetadas, casas danificadas, fotos dos relatos, para orientar a recuperação e o próximo evento. | P2 |
| W13 | **Transparência de recursos** | Depois | Painel público: quanto entrou (público e privado), onde foi aplicado, comprovantes. Sem dados pessoais. | P1 |
| W14 | Memória histórica e relatórios | Depois | Eventos passados, comparativos, exportação para prestação de contas. | P2 |
| W15 | Zona rural | Todas | Núcleos de voluntários, comunidades, rotas mais longas, comunicação por rádio ou líderes locais. | P2 |
| W16 | Usuários e permissões | n/a | Perfis, registro de acesso a dados sensíveis (LGPD). | P2 |

### 2.2 App da população

| # | Tela | Fase | O que resolve | Prioridade |
|---|---|---|---|---|
| M01 | Boas-vindas e configuração | n/a | Escolher a região (localização ou CEP), ativar notificações, tamanho de texto, alto contraste. Sem cadastro obrigatório. | P1 |
| M02 | **Início** | Todas | "Estou em risco?": status da sua região, alerta ativo no topo, previsão, atalhos para abrigo, relatar e ligar 199. | **P0** |
| M03 | **Detalhe do alerta** | Durante | Mensagem completa na estrutura padrão (o quê, onde, o que fazer, até quando, fonte), abrigo mais próximo, checklist do que levar. Funciona offline. | **P0** |
| M04 | Mapa | Todas | Abrigos, áreas de risco e pontos de doação; lista equivalente. | P1 |
| M05 | Detalhe do abrigo | Durante | Endereço, como chegar, vagas, aceita animais, acessibilidade, telefone. | P1 |
| M06 | **Relatar situação** | Durante / Depois | Registrar a condição da casa e da família: quantas pessoas, tipo de dano, fotos, localização, contato, texto livre, CadÚnico opcional. Envio offline com fila. | **P0** |
| M07 | Meus relatos | Durante / Depois | Status de cada pedido (recebido, em análise, equipe a caminho, atendido). | P1 |
| M08 | **Doar** | Depois | Lista do que a Defesa Civil mais precisa agora; escolher material ou valor, forma de entrega (levar ou pedir coleta), fotos dos itens. | **P0** |
| M09 | Acompanhar doação | Depois | Linha do tempo da doação até o destino final. | P1 |
| M10 | Minhas entregas (entregador ou voluntário) | Depois | Rota do dia, contato do receptor, confirmar entrega com foto. | P2 |
| M11 | Transparência | Depois | Versão móvel do W13. | P2 |
| M12 | Prepare-se | Antes | Kit de emergência, plano da família, contatos importantes, guia de áreas de risco ao alugar ou comprar imóvel. | P2 |
| M13 | Receber alertas sem internet | Antes | Como cadastrar o CEP no SMS 40199 e no WhatsApp da Defesa Civil. | P1 |
| M14 | Perfil e acessibilidade | n/a | Regiões seguidas, tamanho de texto, contraste, idioma, dados e consentimentos. | P2 |

---

## 3. Fluxos principais (demonstrar no pitch)

### Fluxo A · Do alerta à ação
`W02 Painel` → `W05 Novo alerta` (preenche, vê as 3 prévias, confirma) → população recebe por WhatsApp, SMS e push → `M02 Início` mostra a faixa do alerta → `M03 Detalhe` → abrigo mais próximo.

### Fluxo B · Do relato ao atendimento
`M06 Relatar situação` (offline: entra na fila) → conexão volta e o relato é enviado → `W07 Relatos` (triagem e atribuição) → `M07 Meus relatos` mostra "Equipe a caminho".

### Fluxo C · Da necessidade à prestação de contas
`W10 Necessidades` publica a lista → `M08 Doar` → `W11 Doações e entregas` agenda a coleta → entregador confirma → `M09 Acompanhar doação` e `W13 Transparência` mostram o destino.

---

## 4. Ordem de construção na maratona

Hoje é sábado à tarde. Ordem sugerida para chegar ao pitch com um protótipo navegável:

| Bloco | Entrega | Saída |
|---|---|---|
| 1 | Validar `design.md` com a equipe (paleta, fonte, níveis de alerta) | Decisões fechadas |
| 2 | Telas P0 em alta fidelidade: M02, M03, M06, M08 e W02, W05, W11 | **Primeira versão já desenhada no canvas de design** |
| 3 | Revisar textos com quem conversou com a Defesa Civil; ajustar nomes de áreas, abrigos e números | Conteúdo realista |
| 4 | Ligar as telas num protótipo clicável (fluxo A completo, B e C resumidos) | Link para o QR code |
| 5 | Telas P1 conforme o tempo, começando por W07, M04 e W13 | Mais profundidade |
| 6 | Capturas para os slides, QR code no último slide, ensaio do pitch | Pitch pronto |

### Divisão sugerida com o time de desenvolvimento

- **Front web:** implementar W02 e W05 primeiro (são o "uau" do pitch); usar os tokens da seção 10 do `design.md`.
- **Front mobile:** M02, M03 e M06 com fila offline (Service Worker + IndexedDB, se for PWA).
- **Back e dados:** endpoint de alertas (gera app, WhatsApp e SMS a partir de um só modelo), relatos e doações.

---

## 5. Perguntas em aberto para a Defesa Civil

Vieram do quadro e mudam telas específicas:

| Pergunta | Telas afetadas |
|---|---|
| Como a Defesa Civil atende a zona rural (agricultura e pecuária)? | W15, W03, M01 |
| Quais sistemas preditivos existem hoje? (foram citados Windy e Nimbus) | W04 |
| Quais equipamentos existem para mapear desastres? (hoje, só drones) | W12 |
| Como funciona hoje o processo das doações privadas? | W10, W11, M08 |
| Quais desastres são mais recorrentes ou causam mais problemas? | W05 (lista de eventos), M12 |
| Além do WhatsApp, quais canais são usados com a população? | W05 (canais), M13 |
| Como os relatórios de desastre são disponibilizados hoje? | W14, W13 |

Fatos que já orientam o desenho: a Prefeitura tem atualmente **7 abrigos mapeados**; os núcleos locais são **voluntários**; doações são principalmente de **materiais** e podem ser **levadas ou coletadas**; não existe **memória histórica** organizada.

---

## 6. Riscos e decisões de design

| Risco | Decisão |
|---|---|
| Alerta disparado por engano | Confirmação em duas etapas com resumo do alcance ("cerca de X pessoas em 3 áreas") e botão "Enviar" só depois da prévia. Alerta pode ser corrigido ou encerrado, nunca apagado. |
| Pânico ou desinformação | Linguagem calma, fonte e horário sempre visíveis, previsão do tempo junto do alerta. |
| Pessoa sem app | O app nunca é o único canal; M13 ensina o SMS 40199; o painel envia WhatsApp e SMS. |
| Dados sensíveis (CadÚnico, crianças) | Campos opcionais com explicação, consentimento separado, dados ocultos por perfil no painel (ver `design.md`, seção 9). |
| Mapa inacessível | Lista equivalente em todas as telas com mapa. |
| Excesso de escopo em 36 h | Só P0 em alta fidelidade; P1 e P2 aparecem no pitch como roadmap. |
