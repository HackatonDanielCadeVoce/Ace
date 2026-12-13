# Wireframes de baixa fidelidade

Esta pasta guarda os wireframes de todas as telas do NEXO (identidade Minuano). Eles foram feitos a partir do código da branch `main` em 13/12/2026. Servem só para visualização: mostram estrutura, hierarquia e fluxo, sem cor nem marca.

- **`NEXO-wireframes.pdf`**: 27 páginas. A capa traz o índice e os fluxos principais. Depois vêm 13 telas mobile e 13 telas web, cada uma no tamanho real.
- **`png/`**: uma imagem por tela no tamanho real. Mobile tem 390 px de largura; web tem 1440 px.
- **`fonte/`**: o gerador em Python, com as telas definidas em `wf_screens.py`.

## Telas

| Mobile (população) | Web (Defesa Civil) |
|---|---|
| M01 Início | W00 Acesso interno |
| M02 Alerta | W01 Painel |
| M03 Mapa | W02 Mapa e previsão |
| M04 Relatar perda | W03 Novo alerta |
| M05 Laudo 1/3 · Moradia | W04 Relatos do WhatsApp |
| M06 Laudo 2/3 · Seus dados | W05 Entregas de recursos |
| M07 Laudo 3/3 · Confira | W06 Mapeamento de danos |
| M08 Pedido enviado | W07 Protocolos e laudos |
| M09 Meus pedidos | W08 Detalhe do protocolo |
| M10 Entrar com gov.br | W09 Abrigos |
| M11 Cadastro Único | W10 Estoque de materiais |
| M12 Realizar entrega | W11 Cadastros |
| M13 Entrega em andamento | W12 Portal da comunidade (público) |

## Como ler

| Elemento | Significa |
|---|---|
| Retângulo com X | Imagem, foto ou mapa |
| Barras cinza | Texto |
| Círculos cinza | Ícones |
| Números em preto | Passos ou itens em ordem |
| Botão cinza-escuro | Ação principal |

## Gerar de novo

O gerador precisa de Python com Playwright (Chromium) e pypdf. Também precisa da fonte Balsamiq Sans, que pode ser baixada com `npm pack @fontsource/balsamiq-sans`.

```sh
cd design/wireframes/fonte
export WF_OUT=saida WF_FONTES=<pasta com balsamiq-sans-latin-400/700-normal.woff2>
python3 wf_build.py && python3 wf_render.py && python3 wf_pdf.py
```

O resultado fica em `saida/`: `NEXO-wireframes.pdf`, `png/` e `pdf/` (uma página por tela).

As telas de alta fidelidade continuam em `design/telas/`. Elas usam a identidade anterior a Minuano.
