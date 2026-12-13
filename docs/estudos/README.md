# Estudos e motor de cenários de Pelotas

[Índice](../README.md) · [Executar o motor](../execucao.md#motor-de-cenários) · [Referências](../referencias.md)

Os estudos foram registrados em etapas durante o HACKAPEL. Os nomes de arquivo preservam a referência NEXO usada no código. Resultados de experimentos diferentes dependem do período, dos municípios de treino e dos alvos escolhidos.

| Pergunta | Leitura | Evidência |
| --- | --- | --- |
| O que os dados sustentam? | [Síntese da investigação](NEXO_resumo_geral.md) | [Auditoria](../../reports/pelotas/auditoria.json) |
| Quais fontes e variáveis foram consideradas? | [Histórico e impactos](NEXO_dados_historicos_impactos.md) | [Manifesto com hashes](../../data/raw/pelotas/manifest.json) |
| Como representar ameaça, exposição e incerteza? | [Especificação inicial](NEXO_motor_preditivo.md) | [Contratos](../../prediction_engine/contracts.py) |
| Qual foi o resultado inicial? | [Viabilidade em Pelotas](NEXO_viabilidade_preditiva_Pelotas.md) | [Métricas de referência](../../reports/pelotas/metricas.csv) |
| O que muda com dados ambientais? | [Chuva, inundação e estiagem](NEXO_chuva_inundacao_seca_impactos.md) | [Série cruzada](../../data/processed/pelotas/ambiental/eventos_pelotas_ambiente_impactos.csv) |
| O que o protótipo calcula? | [Arquitetura dos modelos](NEXO_arquitetura_preditiva_completa.md) | [Rodada 1](../../reports/pelotas/benchmark_ia.json) · [Rodada 2](../../reports/pelotas/benchmark_ia_r2.json) |

## Reprodução

A partir da raiz, com o [ambiente Python](../execucao.md#motor-de-cenários) ativo, execute `python -m unittest discover -s tests -v`. A suíte verifica comportamento do software. Para consultar estimativas existentes, use diretamente os [relatórios versionados](../../reports/pelotas/).

Uma nova aquisição pode alterar arquivos e depende da disponibilidade dos provedores. Use uma cópia de trabalho separada. O CSV bruto do Atlas, PDFs e parte das leituras diárias do HidroSens ficaram fora do Git. Os [scripts de aquisição](../../scripts/) incluem opções de download e os manifestos preservam a procedência. Para o painel, as entradas processadas já estão no repositório.

A simulação usa um modelo simplificado do terreno. A validação local tem poucos eventos extremos. Nível relativo simulado, cota medida e previsão meteorológica são grandezas diferentes. Confirme acessos viários, abrigos e condições em campo antes de qualquer decisão operacional.
