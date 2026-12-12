# NEXO · Plano de telas

> Baseado no escopo definido pela equipe e no [`design.md`](../design.md).
> Hackapel 2026 · maratona de 12/12 (sáb., 8h) a 13/12 (dom., 20h).
> As telas estão desenhadas no canvas de design da equipe: https://claude.ai/artifact/XWBz4N2HpWZkaGBRUhhnCE

## 1. Escopo

O NEXO é um **sistema web para a administração da Defesa Civil de Pelotas**, com uma parte pública para a população.

### Dois tipos de desastre

| Tipo | O que é | Exemplos |
|---|---|---|
| **Desastres naturais** | Eventos climáticos que atingem muitas famílias ao mesmo tempo, principalmente as vulneráveis. A perda mais comum é o **destelhamento**. | Enchente, ciclone, tempestade, vendaval, granizo |
| **Desastres individuais** | Situações isoladas que precisam de intervenção da Defesa Civil. Viram **protocolos** e costumam envolver vários órgãos. | Moradia com risco de desabamento, ocupação irregular, incêndio, árvore com risco de queda |

### Fases dos desastres naturais

| Fase | O que o sistema faz |
|---|---|
| **Antes** | Informação pública sobre possíveis desastres; predição com dados geográficos e meteorológicos; mapa da cidade com modos (abrigos, áreas de alagamento, faixa de ventos fortes) |
| **Durante** | Alertas para a população; recebimento dos relatos pelo WhatsApp |
| **Depois** | Coordenação das entregas de recursos (equipes, protocolos, secretarias e outros órgãos, fornecedores, banco de materiais); mapeamento dos danos e das áreas afetadas, guardado para os próximos eventos |

### De onde vêm os dados da população

O **relato de perdas já é feito pelo chatbot da Defesa Civil no WhatsApp**. O NEXO **não refaz esse formulário**: ele importa o que o chatbot coletou e centraliza no sistema, para a administração e para a predição.

Dados recebidos de cada relato: localização, quantidade de pessoas na família, vulnerabilidade (idoso, pessoa com deficiência etc.), CPF, nome, contato e imagens da perda. O sistema **cruza esses dados com o CadÚnico** do governo federal para priorizar famílias vulneráveis.

### O que a população faz no app (ou site)

- Ver alertas, previsão e o mapa com os modos.
- Ser levada ao WhatsApp da Defesa Civil para relatar perdas.
- **Pedir laudo** que comprova que mora em área de risco ou local irregular, para entrar com processo em programas habitacionais.
- Acompanhar os próprios pedidos e protocolos.

---

## 2. Telas desenhadas

### 2.1 App da população (fluxo completo, navegável no modo Apresentar)

| # | Tela | O que resolve |
|---|---|---|
| A01 | **Início** | Alerta ativo no topo, previsão resumida, atalhos para mapa, relatar, pedir laudo e acompanhar pedidos. Botão 199 sempre visível. |
| A02 | **Detalhe do alerta** | O quê, onde, o que fazer (3 ações), até quando, fonte e horário, abrigo mais próximo, ligar 199 ou 193. Funciona sem internet. |
| A03 | **Mapa** | Modos **Abrigos**, **Alagamento** e **Ventos fortes**, que trocam a camada do mapa e a lista abaixo dele. A lista é a versão acessível do mapa. |
| A04 | **Relatar perda ou dano** | Explica que o relato é pelo WhatsApp, lista o que ter em mãos, informa o uso dos dados e do CadÚnico e abre o WhatsApp. |
| A05 | **Pedir laudo · 1 de 3** | Situação da moradia (desabamento, alagamento, ocupação irregular, outra) e endereço. |
| A06 | **Pedir laudo · 2 de 3** | Nome, CPF, telefone com WhatsApp e fotos da moradia. |
| A07 | **Pedir laudo · 3 de 3** | Revisão com "Alterar" em cada item, declaração e autorização do CadÚnico. |
| A08 | **Pedido enviado** | Número do protocolo e o que acontece depois (análise, vistoria, laudo). |
| A09 | **Meus pedidos** | Linha do tempo do pedido atual e pedidos anteriores. |
| A10 | **Entrar com gov.br (opcional)** | Explica que entrar é opcional (alertas, mapa e abrigos funcionam sem cadastro) e o que se ganha: dados preenchidos, pedidos em qualquer celular, prioridade via Cadastro Único. |
| A11 | **Vincular Cadastro Único** | Pede autorização para consultar o Cadastro Único (pessoas da família, endereço, renda e programas sociais, data de atualização), explica o uso dos dados e indica o CRAS para quem não tem cadastro. |

Fluxo: `A01 → A02 → A03`, `A01 → A04 → WhatsApp`, `A01 → A05 → A06 → A07 → A08 → A09`, e o login opcional `A01 ou A05 → A10 → A11 → A01`. Com o login, a etapa A06 já vem preenchida.

### 2.2 Sistema da Defesa Civil (web)

| # | Tela | Área | O que resolve |
|---|---|---|---|
| W01 | **Painel** | Visão geral | Faixa de situação (relatos do dia, famílias atingidas, protocolos abertos, entregas), desastres naturais (alerta ativo e recuperação do último evento) e desastres individuais (protocolos urgentes), relatos recentes do WhatsApp. |
| W02 | **Mapa e previsão** | Naturais · Antes | Mapa com 5 modos (abrigos, alagamento, ventos fortes, relatos do WhatsApp, danos), previsão de 72 h e predição por região, com atalho para criar alerta. |
| W03 | **Novo alerta** | Naturais · Durante | Um formulário gera as mensagens de WhatsApp, app e site e SMS, com prévia e confirmação em etapas. |
| W04 | **Relatos do WhatsApp** | Naturais · Durante e depois | Lista filtrável dos relatos do chatbot e detalhe com dados mascarados (CPF, contato), vulnerabilidade, resultado do cruzamento com o CadÚnico, fotos e ações (incluir na entrega, abrir protocolo). |
| W05 | **Entregas de recursos** | Naturais · Depois | Entregas por família (materiais, equipe, órgãos, fornecedor, situação), banco de materiais com alerta de reposição, órgãos envolvidos e fornecedores. |
| W06 | **Mapeamento de danos** | Naturais · Depois | Danos por bairro no mapa e em tabela, famílias vulneráveis e atendidas, botão para salvar no histórico que alimenta a predição. |
| W07 | **Protocolos e laudos** | Individuais | Lista com filtros por tipo, origem (WhatsApp, app, telefone), órgãos envolvidos, situação e prazo. |
| W08 | **Protocolo de laudo** | Individuais | Dados da solicitação, andamento (recebido, triagem, vistoria, laudo, encaminhamento), órgãos envolvidos e ações. "Emitir laudo" fica bloqueado até a vistoria. |

Fluxo do pitch:
1. `W02` mostra a predição → `W03` cria o alerta → `A01`/`A02` mostram o alerta para a população.
2. O vendaval passou: `W04` recebe os relatos do WhatsApp cruzados com o CadÚnico → `W05` coordena as entregas → `W06` registra os danos para o próximo evento.
3. Desastre individual: `A05`–`A08` pedem o laudo → `W07` lista o protocolo → `W08` agenda a vistoria e emite o laudo → `A09` mostra o andamento.

---

## 3. Próximas telas (se der tempo)

| Tela | Por quê |
|---|---|
| Revisar alcance e confirmar envio do alerta (etapas 2 e 3 do W03) | Evita disparo por engano |
| Detalhe de protocolo de árvore, desabamento e incêndio | Cada tipo tem órgãos e etapas diferentes |
| Equipes e agenda de entregas | Escala de quem entrega o quê e quando |
| Banco de materiais completo | Entrada e saída de estoque, por evento |
| Transparência pública | Para onde foram os recursos públicos e as doações, sem dados pessoais |
| Zona rural | Núcleos de voluntários, comunidades e logística mais longa |

---

## 4. Notas de implementação

- **Mapa:** usar uma API de mapa (por exemplo, Leaflet ou MapLibre com OpenStreetMap). O desenho atual é ilustrativo. Cada modo é uma camada; toda camada precisa de uma lista equivalente para acessibilidade.
- **Integração com o WhatsApp:** importar periodicamente os relatos do chatbot da Defesa Civil e mostrar a hora da última sincronização.
- **Login gov.br:** opcional, pela integração oficial de login do gov.br; o app nunca recebe a senha.
- **CadÚnico:** consulta por CPF, só com autorização registrada (A11); mostrar só o resultado necessário (inscrita ou não, programa social, data do cadastro) e permitir cancelar a autorização.
- **LGPD:** CPF e contato mascarados por padrão, "ver dados completos" registra quem acessou.
- **Dados de exemplo:** números, nomes e datas nas telas são fictícios. Bairros, áreas de risco e abrigos vêm das enchentes de 2024 em Pelotas e devem ser validados com a Defesa Civil.

---

## 5. Perguntas em aberto para a Defesa Civil

| Pergunta | Telas afetadas |
|---|---|
| O chatbot do WhatsApp tem API ou exportação? Com que frequência dá para sincronizar? | W04, W01 |
| Qual o número oficial do WhatsApp da Defesa Civil de Pelotas? | A04, A09 |
| Quais órgãos participam de cada tipo de protocolo individual? | W07, W08 |
| Como é o modelo de laudo hoje e quem assina? | W08, A08 |
| Quais sistemas de previsão a equipe já usa? | W02 |
| Como a zona rural é atendida hoje? | Próximas telas |
