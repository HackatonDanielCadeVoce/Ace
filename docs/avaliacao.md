# Minuano na banca do HACKAPEL 2026

[Início](../README.md) · [Instalação](execucao.md) · [Fontes](referencias.md)

## Objetivo geral

Ajudar Pelotas a antecipar impactos de eventos climáticos e acompanhar o atendimento às famílias, do primeiro aviso à entrega de recursos. A questão central é como priorizar territórios e manter um histórico verificável quando a conexão do morador falha.

## Objetivos específicos e requisitos funcionais

| Objetivo | Ação que a banca pode verificar | Evidência no código |
| --- | --- | --- |
| Antecipar áreas afetadas | Variar os parâmetros do cenário e comparar exposição e isolamento viário. | [Orquestrador](../prediction_engine/orchestrator.py) · [rede viária](../prediction_engine/impact/mobility_graph.py) |
| Estimar demanda por assistência | Examinar estimativas distintas para desabrigados e desalojados e suas faixas de incerteza. | [Modelos de impacto](../prediction_engine/models/impact_ml.py) · [experimento](../reports/pelotas/benchmark_ia_r2.json) |
| Comunicar riscos de forma acessível | Verificar fonte, validade, ações, temas e alternativa em lista ao mapa. | [Telas do app](../mobile/src/screens/) · [guia de comunicação](comunicacao-calma.md) |
| Manter o vínculo com a família | Salvar um pedido sem sinal, sincronizar, localizar o protocolo e consultar seu andamento. | [Fila](../mobile/src/pedidos.ts) · [API](../src/app/api/publico/laudos/route.ts) · [deduplicação](../database/migrations/012_reenvio_laudo_publico.sql) |
| Acompanhar o uso dos recursos | Inspecionar materiais, saldos e reservas e distinguir o acesso do executor do acompanhamento pelo cidadão. | [Remessas](remessas.md) · [teste automatizado](../scripts/test-remessas.cjs) |

## Roteiro de cinco minutos

Prepare a [demonstração integrada](execucao.md), com o motor na porta 8000 e o app na 5173. Mantenha a sessão do operador em uma janela e o app em outra. Use um perfil de navegador descartável.

1. **0–1 min · Reconhecer o risco.** No [mapa do painel](http://127.0.0.1:3000/mapa-previsao), compare dois horizontes de simulação. Observe a mancha, a população exposta e as áreas isoladas. Abra um setor para ver os detalhes.
2. **1–2 min · Consultar o aviso.** No [app](http://127.0.0.1:5173), abra o alerta de exemplo e o mapa. Alterne entre áreas de risco e abrigos. A carga inicial cria um aviso válido por 12 horas. Uma referência histórica de abrigo pode aparecer sem vagas confirmadas.
3. **2–3 min · Ficar sem rede.** Abra **Pedir laudo**, preencha os dados de teste abaixo e avance até a revisão. Nas ferramentas de desenvolvimento do navegador, marque a rede como *Offline* apenas na aba do app. Confirme o pedido e consulte a fila. Evite recarregar a aba no servidor de desenvolvimento.
4. **3–4 min · Retomar.** Reative a rede e consulte **Meus pedidos**. Se necessário, use **Enviar agora**. Copie o número confirmado e localize-o em [Protocolos e laudos](http://127.0.0.1:3000/protocolos-laudos). No detalhe, clique em **Etapa 1 · Triagem e Órgãos**, selecione **Em análise** na situação do protocolo e clique em **Atualizar situação**. No app, toque em **Atualizar andamento**.
5. **4–5 min · Conferir os recursos.** Volte ao [painel](http://127.0.0.1:3000/), consulte as [entregas de exemplo](http://127.0.0.1:3000/entregas-recursos) e o [estoque](http://127.0.0.1:3000/estoque). Uma remessa tem seus próprios códigos. Um laudo não gera uma entrega automaticamente.

Para a base local descartável, use **Morador Exemplo**, CPF de teste `123.456.789-09`, telefone `(53) 99999-0000`, CEP `96000-000` e endereço fictício **Rua de Teste, 12, Centro, Pelotas**. Confira os campos após o preenchimento automático. Pule fotos e localização. Não ligue, compartilhe nem envie mensagens a partir da demonstração.

## Como interpretar os resultados

- **Base observada.** O SGB mapeou 11 setores em Pelotas em 2025. O número de pessoas em um setor difere da quantidade exposta em determinado cenário e do total efetivamente atendido.
- **Simulação.** A combinação de chuva, vento e nível relativo da água muda a área potencialmente inundada. A frequência em cenários de Monte Carlo depende das hipóteses de entrada. Não equivale à probabilidade oficial de inundação.
- **Aprendizado de máquina.** O [segundo experimento](../scripts/benchmark_predicao_r2.py) avalia modelos de impacto com corte temporal e Pelotas fora do treino. Há quatro casos locais no teste de 2023 a 2025. Um erro menor nessa amostra ainda exige validação em novas cheias.
- **Logística.** O [motor](../backend/api.py) propõe alocação de recursos. A sugestão não movimenta o saldo do PostgreSQL. O fluxo operacional exige confirmação e registro de cada movimento.
- **IA no desenvolvimento.** A equipe usou assistência de IA na elaboração de protótipos e na revisão de código e documentação. O histórico registra revisões do mapa e da atualização do app. A execução dos modelos locais independe de uma chave de IA generativa.

## Viabilidade e expansão

A demonstração usa software livre, dados locais e serviços externos identificados nas [referências](referencias.md). Um piloto municipal precisaria de orçamento para hospedagem, monitoramento, suporte, atualização cartográfica e acordos de integração. Não há estimativa de economia validada em campo.

Para outro município, substitua a delimitação e os setores do SGB, o relevo, a rede viária e os pontos de abrigo. Reavalie séries ambientais, modelos, permissões, regras de comunicação e capacidade de atendimento com a equipe local. A prioridade de atendimento e a publicação de alertas cabem a pessoas autorizadas.
