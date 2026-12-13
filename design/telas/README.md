# Telas do Minuano

Exportações do canvas de 12/12/2026. São desenhos de referência feitos sob a marca de desenvolvimento NEXO, com textos e dados de exemplo. Compare com as [capturas da demonstração](../../docs/imagens/) e o [guia das telas implementadas](../../docs/HANDOFF.md).

## `png/`

Imagens das telas no tamanho real (1×).

| Prefixo | Interface | Tamanho |
|---|---|---|
| `A01`–`A11` | App da população | 390 px de largura (A02 mostra a tela inteira rolada) |
| `W01`–`W08` | Sistema da Defesa Civil (web) | 1440 px de largura |
| `Fundamentos` | Paleta, níveis de alerta, tipografia, componentes | 1440 × 1360 px |

Fluxo do app: A01 Início → A02 Alerta → A03 Mapa → A04 Relatar pelo WhatsApp → A05–A07 Pedir laudo → A08 Pedido enviado → A09 Meus pedidos. Opcional: A10 Entrar com gov.br → A11 Vincular Cadastro Único.

## `fonte/`

Código-fonte das telas no formato do canvas (`.dc.html`) e o índice `canvas.json`.

- Use como **referência para implementar**: textos, cores, tamanhos, espaçamentos e estrutura semântica (rótulos, `aria-*`) estão inline no HTML.
- Os arquivos **não abrem sozinhos no navegador**: dependem do runtime do canvas (`support.js`).
- Tokens e regras de componente estão em [`design.md`](../../design.md).

Os dados nas telas são de exemplo.
