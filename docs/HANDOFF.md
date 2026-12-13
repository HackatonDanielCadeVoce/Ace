# Minuano · Guia de telas para a demonstração

[Início](../README.md) · [Roteiro testado](avaliacao.md) · [Guia de design](../design.md) · [Telas originais](../design/telas/README.md)

## Como apresentar o produto

Abra [Mapa e previsão](http://127.0.0.1:3000/mapa-previsao) no painel e [Início](http://127.0.0.1:5173) no app. Use a mesma cidade nas duas telas. Identifique a data da previsão e diferencie uma área simulada de um alerta publicado. Para mostrar o atendimento, salve um pedido sem internet, acompanhe a sincronização e altere sua situação no painel.

| Objetivo | App ou web | Implementação |
| --- | --- | --- |
| Consultar um aviso | `#/` e `#/alerta` | [Início](../mobile/src/screens/Inicio.tsx) e [detalhe](../mobile/src/screens/Alerta.tsx) |
| Examinar risco, abrigos e vento | `#/mapa` | [Mapa](../mobile/src/screens/Mapa.tsx) |
| Ler orientações | `#/guias` | [Guias ilustrados](../mobile/src/components/TirinhasDefesaCivil.tsx) |
| Solicitar laudo e consultar retorno | `#/laudo/1` a `#/laudo/3` e `#/pedidos` | [Solicitação](../mobile/src/screens/Laudo.tsx) e [pedidos](../mobile/src/screens/MeusPedidos.tsx) |
| Acessar uma remessa | `#/remessa` | [Entrega por código](remessas.md) |
| Acompanhar a cidade | `/`, `/mapa-previsao` e `/abrigos` | [Painel](../src/app/page.tsx) e [mapa](../src/app/mapa-previsao/) |
| Atender um pedido | `/protocolos-laudos` e detalhe | [Etapas do protocolo](../src/components/dashboard/protocols/protocol-operations-panel.tsx) |
| Consultar recursos e cadastros | `/estoque`, `/entregas-recursos` e `/cadastros` | [Cobertura das operações](cobertura-cadastros.md) |

## Referências para novas telas

Use os [arquivos da marca](../public/identity/README.md) e a tipografia local. Confirme foco de teclado, zoom, contraste, rótulos e indicação por texto dos níveis de risco. Teste rede lenta, ausência de GPS, ausência de alertas e boletim indisponível como estados distintos. O alvo de acessibilidade é WCAG 2.2 AA.

As [capturas atuais](imagens/) mostram o produto em execução. Os [desenhos iniciais](../design/telas/png/) registram hipóteses da equipe e podem exibir a marca anterior, textos e integrações planejadas. Use somente dados fictícios em demonstrações e capturas.
