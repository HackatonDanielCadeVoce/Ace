# Cobertura dos cadastros administrativos

Análise do schema `dc`, das páginas e das rotas de escrita em 13/12/2026. Uma tabela de vínculo ou histórico não precisa de um formulário independente: deve ser preenchida dentro do fluxo correspondente.

## Cadastros disponíveis

| Cadastro | Tela | Operações e limites |
|---|---|---|
| Eventos de desastre e tipos associados | `/eventos` | Incluir, consultar, pesquisar, editar período, situação e tipos. Encerramento preserva vínculos e histórico. |
| Fontes de dados | `/fontes` | Incluir, consultar, editar referência/organização e ativar/desativar. Não instala conectores ou coleta automaticamente. |
| Depósitos e endereço operacional | `/cadastros?tipo=depositos` | Incluir, consultar, editar e ativar/desativar; restritos ao órgão da sessão. Alimentam o estoque e as entregas existentes. |
| Fornecedores | `/cadastros?tipo=fornecedores` | Incluir, consultar, editar e ativar/desativar; disponíveis nas entradas de estoque. |
| Órgãos | `/cadastros?tipo=orgaos` | Incluir, consultar, editar e ativar/desativar. Impede desativar o órgão da própria sessão. |
| Abrigos e endereço operacional | `/cadastros?tipo=abrigos` | Incluir, consultar, editar capacidade e ativar/desativar; restritos ao órgão. Não abre uma operação nem publica ocupação. |
| Tipos de ocorrência | `/cadastros?tipo=tipos` | Incluir, consultar, editar código/nome e ativar/desativar. Tipos inativos existentes podem ser preservados nos eventos, mas não usados em novos vínculos. |
| Materiais | `/cadastros?tipo=materiais` | Incluir, consultar, editar e desativar. Unidade histórica e fracionamento são protegidos. Entradas e transferências permanecem no estoque. |
| Entregas | `/entregas-recursos` | Preparação, remessas por código, reserva, retirada com baixa, conclusão digital, problemas, troca de executor, cancelamento e devolução integral. Ver [fluxo de remessas](remessas.md). |
| Alertas | `/alertas/novo` | Rascunho, publicação, substituição e retirada já existentes. Novas fontes e eventos entram nas seleções ao recarregar a tela. |
| Danos | `/mapeamento-danos` | Registro verificado e consultas já existentes; novos eventos entram na seleção ao recarregar. |
| Atendimento de protocolo existente | `/protocolos-laudos/[id]` | Responsável, tarefas, encaminhamentos, vistorias, documentos e arquivos conforme permissões já existentes. Não substitui a abertura da ocorrência/protocolo. |

## Lacunas restantes

| Prioridade | Fluxo ausente ou incompleto | Impacto / tabelas envolvidas |
|---|---|---|
| Alta | Recepção do WhatsApp e abertura de ocorrência/protocolo | Ainda não há fluxo completo de ingestão ou abertura manual; envolve `ocorrencia`, `protocolo`, locais e vínculos de importação. Listagens demonstrativas não substituem esse fluxo. |
| Alta | Pessoas, famílias e vínculos com ocorrências | Sem cadastro completo e controlado de beneficiários, imóveis, residência e vulnerabilidades, não é possível iniciar uma entrega para uma nova família só pela interface. Exige tratamento dos dados pessoais e permissões específicas. |
| Alta | Usuários internos e perfis | O administrador local é provisionado por comando, mas faltam telas para novos operadores administrativos, permissões, bloqueio de conta e redefinição de senha. Não haverá cadastro de equipes ou trabalhadores de transporte. |
| Alta | Áreas geográficas e vínculo com eventos | A publicação de alertas geográficos depende de áreas válidas e fontes cadastradas. Falta desenhar/importar geometria, revisar procedência/validade, publicar e vincular áreas previstas/atingidas. |
| Alta | Operação de abrigo e acolhimento | Cadastrar o abrigo físico não basta para abrir atendimento, receber famílias, controlar pessoas acolhidas, vagas, transferências e encerramento. |
| Média | Sistemas de origem e importações | Faltam configuração de conectores, execução/revisão dos lotes e tratamento de duplicidades/erros. `fonte_dados` documenta procedência; `sistema_origem` controla integrações e não deve ser confundido com fonte. |
| Média | Observações e previsões ambientais | Falta fluxo para importar/revisar dados, unidade, procedência e validade. Registrar uma fonte não alimenta `observacao_ambiental` ou `previsao_ambiental`. |
| Média | Procedimentos operacionais e etapas | Faltam criação, ordenação e manutenção dos protocolos de atuação por tipo de ocorrência e órgão. |
| Média | Catálogo de vulnerabilidades e revisão CadÚnico | Faltam manutenção das condições, registro restrito de vulnerabilidades e revisão de consultas autorizadas ao CadÚnico. Não disponibilizar edição genérica de respostas do governo. |
| Média | Solicitações de laudo pelo cidadão | A emissão no atendimento existente não substitui o fluxo de solicitação, identificação do imóvel e acompanhamento pelo cidadão. |

Auditoria, histórico, itens de movimentos e tabelas de vínculo devem continuar sendo produzidos pelos fluxos de negócio. Não devem receber formulários genéricos de alteração ou exclusão.

## Acesso e instalação

As novas telas e APIs exigem uma sessão real e `cadastro.gerenciar`. A migração `009_permissao_cadastros.sql` adiciona essa permissão ao perfil `administrador_sistema`, se existente. O comando de criação do administrador também associa todas as permissões já cadastradas. Demais perfis não recebem acesso automaticamente.

Os catálogos de eventos, fontes, materiais, fornecedores, órgãos e tipos são compartilhados. Depósitos e abrigos usam o órgão da sessão, sem aceitar `orgao_id` enviado pelo cliente. Alterações exigem justificativa e usam o contexto de autoria da transação; não há exclusão física na interface. Endereços operacionais são criados dentro da mesma transação, sem editar endereços compartilhados ou expor uma listagem de endereços residenciais. Equipes foram retiradas dos cadastros e das novas atribuições; vínculos anteriores permanecem para leitura histórica.

Em instalações com a role `nexus_app` restrita, o responsável pelo banco deve aplicar os grants específicos após a migração:

```sql
GRANT SELECT, INSERT, UPDATE ON
  dc.evento_desastre, dc.fonte_dados, dc.deposito, dc.fornecedor,
  dc.material, dc.orgao, dc.abrigo, dc.tipo_ocorrencia TO nexus_app;
GRANT SELECT, INSERT, DELETE ON dc.evento_tipo TO nexus_app;
GRANT SELECT, INSERT ON dc.local TO nexus_app;
```

As funções de auditoria e os grants operacionais já documentados no projeto continuam necessários. A migração não altera privilégios de conexão ou roles de outros ambientes.

## Verificação realizada

TypeScript e ESLint dos arquivos novos passaram. Inclusão, consulta, edição, desativação, autoria no histórico, limites de coordenadas/capacidade, datas, referências, permissão, recusa de simulação e isolamento por órgão foram verificados em transação revertida no PostgreSQL local, sem manter cadastros de teste.

As oito telas foram abertas no navegador autenticado, sem erros de JavaScript. As APIs recusaram sessão ausente (401), entrada inválida (400) e origem externa (403). A tela de eventos foi conferida em 1440 px e 390 px, sem transbordamento horizontal.
