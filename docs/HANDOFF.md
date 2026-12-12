# NEXO · Handoff de design

> Estado em 12/12/2026, 15h40 · Hackapel 2026 · equipe Ace
> Para quem vai continuar o design, implementar as telas ou montar o pitch.

## 1. Onde está cada coisa

| O quê | Onde |
|---|---|
| Telas (canvas de design) | https://claude.ai/artifact/XWBz4N2HpWZkaGBRUhhnCE (privado: o dono precisa compartilhar pelo próprio canvas) |
| Regras de design (cores, tipografia, componentes, acessibilidade, tom) | [`design.md`](../design.md) |
| Lista de telas, fluxos do pitch, perguntas para a Defesa Civil | [`docs/plano-de-telas.md`](plano-de-telas.md) |
| Técnicas para acalmar a população, com fontes | [`docs/comunicacao-calma.md`](comunicacao-calma.md) |
| Registro de todas as decisões e opções consideradas | [`docs/DECISOES.md`](DECISOES.md) |
| App da população (PWA) | [`mobile/`](../mobile/) |
| Este documento | `docs/HANDOFF.md` |

## 2. O que o NEXO é (resumo)

Sistema web da **Defesa Civil de Pelotas** com uma parte pública para a população.

- **Desastres naturais** (enchente, ciclone, tempestade, vendaval, granizo), em três fases: **antes** (informação pública, predição, mapa com modos), **durante** (alertas, relatos que chegam pelo chatbot do WhatsApp), **depois** (entregas de recursos e mapeamento de danos).
- **Desastres individuais** (risco de desabamento, ocupação irregular, incêndio, árvore com risco de queda): protocolos com vários órgãos e **pedido de laudo** para programas habitacionais.
- O **relato de perdas continua no chatbot do WhatsApp**. O sistema importa esses dados e **cruza com o CadÚnico**.

## 3. Telas prontas

**App da população** (fluxo completo, navegável no modo Apresentar do canvas):
A01 Início · A02 Alerta (versão calma, com foto e capacidade do abrigo) · A03 Mapa (troca de camadas, "Você está aqui") · A04 Relatar pelo WhatsApp · A05–A07 Pedir laudo em 3 etapas · A08 Pedido enviado · A09 Meus pedidos · A10 Entrar com gov.br (opcional) · A11 Vincular Cadastro Único.

**Sistema da Defesa Civil (web):**
W01 Painel · W02 Mapa e previsão (5 modos) · W03 Novo alerta · W04 Relatos do WhatsApp (com CadÚnico) · W05 Entregas de recursos · W06 Mapeamento de danos · W07 Protocolos e laudos · W08 Protocolo de laudo.

Também há a prancha **Fundamentos** (paleta, níveis de alerta, tipografia, componentes).

## 4. Decisões já tomadas

- **Visual institucional e sóbrio.** Azul como cor da marca; cores fortes só para os níveis de alerta.
- **4 níveis de alerta** (Informativo, Atenção, Severo, Extremo), sempre com **cor + forma do ícone + texto**.
- **Fonte:** Atkinson Hyperlegible Next. Se a Prefeitura exigir o padrão gov.br, trocar por Rawline sem mudar a escala.
- **Acessibilidade:** meta WCAG 2.2 AA, contraste de todas as cores já medido, alvos de toque de 48 px, todo mapa com lista equivalente.
- **Sem "cara de IA":** nada de rótulo pequeno em caixa alta acima de título, grade de cartões iguais, selos em caixa alta ou fonte mono decorativa (ver "Padrões a evitar" no `design.md`).
- **Alertas calmos e acionáveis:** a tela de alerta diz o que fazer, até quando e quem está cuidando, sem exagero (ver `comunicacao-calma.md`).
- **Dados pessoais** mascarados por padrão no sistema; "ver dados completos" registra o acesso (LGPD).

## 5. O que falta

| Prioridade | Item |
|---|---|
| Alta | Colocar a **foto real do abrigo** no espaço reservado da tela A02: arrastar a imagem para o quadro no canvas, ou selecionar o quadro e colar. Usar foto própria ou com autorização de uso. |
| Média | Testar as telas de alerta com moradores de Pelotas (a evidência sobre alertas vem quase toda dos EUA e da Austrália). |
| Alta | Trocar o **número do WhatsApp da Defesa Civil** (hoje `[NÚMERO]`). |
| Alta | Validar com a Defesa Civil bairros, áreas de risco, abrigos e órgãos de cada tipo de protocolo. |
| Média | **Atualização da ocupação dos abrigos:** tela "Atualizar ocupação" para o coordenador do abrigo (ou comando no WhatsApp, ex.: "OCUPAÇÃO 86"); vagas calculadas a partir da capacidade cadastrada; acima de 2 h sem atualizar, o app mostra "Confirme as vagas pelo 199" e o painel destaca o abrigo; acima de 90%, "Quase lotado"; lotado sai da sugestão de abrigo mais próximo. |
| Média | Etapas 2 e 3 do Novo alerta (revisar alcance e confirmar envio). |
| Média | Detalhe dos outros tipos de protocolo (árvore, desabamento, incêndio). |
| Média | Equipes e agenda de entregas; banco de materiais completo. |
| Baixa | Transparência pública de recursos; zona rural. |

## 6. Para implementar

- **Tokens:** copiar o bloco de CSS da seção 10 do `design.md`.
- **Ícones:** Lucide.
- **Mapa:** Leaflet ou MapLibre com OpenStreetMap; cada modo é uma camada, com lista equivalente.
- **WhatsApp:** importar os relatos do chatbot da Defesa Civil e mostrar a hora da última sincronização.
- **CadÚnico:** consulta por CPF; mostrar só o necessário.
- **App:** PWA para funcionar sem internet (último alerta, abrigos e contatos ficam salvos).

## 7. Perguntas em aberto para a Defesa Civil

Estão em `docs/plano-de-telas.md`, seção 5. As principais: como exportar os dados do chatbot do WhatsApp, qual o número oficial, quais órgãos participam de cada protocolo e como é o laudo hoje.

## 8. Repositório

Branch `design/telas-iniciais`, com os commits de documentação. O push para `HackatonDanielCadeVoce/Ace` depende de a conta que vai enviar ter permissão de escrita no repositório.
