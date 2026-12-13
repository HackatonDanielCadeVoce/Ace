# Plano de regras de negócio e integração com PostgreSQL

> **Registro histórico do planejamento T00–T12.** As hipóteses de instalação e o estado local abaixo correspondem à etapa inicial do painel. A entrega inclui também as migrações 008–012, o app integrado, as remessas e o motor Python. Consulte [execução](execucao.md), [cadastros atuais](cobertura-cadastros.md) e [permissões](../database/README.md) para reproduzir a versão da banca.

## 1. Objetivo e limites

Este plano organiza a integração gradual das telas do Minuano com o modelo PostgreSQL/PostGIS existente, define as regras de negócio que a aplicação deverá respeitar e divide o trabalho em tarefas independentes. T00–T12 têm implementação inicial; grants mínimos T09–T12 foram aplicados ao banco local, enquanto homologação com usuários/dados autorizados e configuração de outros ambientes ainda estão pendentes.

O banco local foi preparado em tarefa autorizada anterior. As migrations existentes não foram editadas. A aplicação não as executa no startup e não cria usuários, protocolos ou dados fictícios.

### Princípios de implementação

1. Preservar o banco existente. Começar com inspeção autorizada somente de leitura. Não criar banco, aplicar migrações nem alterar dados sem solicitação e aprovação explícitas.
2. Não transformar as demonstrações atuais em dados operacionais. Os arquivos `src/data/*-demo.ts` contêm exemplos, contagens de mockup, dados mascarados e valores não oficiais; não devem ser carregados no banco.
3. Manter o PostgreSQL acessível somente no servidor. Nenhuma credencial, consulta SQL ou conexão `pg` deve chegar ao navegador/PWA.
4. Não habilitar leitura privada nem escrita operacional antes de definir autenticação, autorização, escopo por órgão e contexto de auditoria.
5. Aproveitar as restrições do banco. Regras já implementadas não devem ser duplicadas com lógica divergente; a aplicação deve traduzi-las em validação clara e respostas adequadas.
6. Criar uma migração nova e aditiva somente se uma lacuna confirmada exigir alteração de schema. Não editar migrações possivelmente aplicadas.

## 2. Estado atual observado

### Banco e migrações

- O modelo documenta 63 entidades em PostgreSQL 18/PostGIS 3.7, no schema privado `dc`; as projeções públicas ficam em `publico`; o controle de versões fica em `public.schema_migrations`.
- Há sete migrações, `001_estrutura.sql` a `007_periodos_excedentes.sql`. Elas criam tabelas, FKs, índices espaciais e temporais, catálogos, auditoria, validações transacionais, estoque e views públicas.
- `database/manage.py` executa migrações em transação, com advisory lock e verificação SHA-256. Não oferece rollback destrutivo. A orientação do repositório é adicionar migrações, nunca editar versões aplicadas.
- `database/compose.yaml` descreve uma instância local isolada em `127.0.0.1:5433`, com volume persistente. Serve para desenvolvimento/testes, não é evidência do banco operacional.
- Os testes existentes cobrem integridade, histórico, alertas, importações, privacidade das views, estoque, abrigos e parte da concorrência. A suíte de acesso exige privilégios elevados em banco de teste; `tests/concurrency.py` cria e remove um banco temporário.

### Aplicação

- A dependência `pg` e a conexão server-only existem em `src/lib/db.ts`. O pool tem limite de cinco conexões. `GET /api/health/db` continua limitado a `SELECT 1`; consultas operacionais usam transações read-only com contexto local em `src/lib/db-transaction.ts`.
- A autenticação via Auth.js Credentials substitui o OIDC: login e cadastro usam usuário/senha, com senha em hash scrypt. Cadastro cria operadores apenas na organização `NEXUS - Ambiente de testes` e atribui o perfil exclusivo de leitura `nexus_self_registration_readonly`; uma função `SECURITY DEFINER` restringe essa atribuição. Sessões duram oito horas.
- W03, W05, W06 e W02 têm serviços/APIs server-side para alertas, estoque/entregas, danos agregados e views públicas de áreas/abrigos/alertas. W07/W08 leem protocolos reais no servidor e aplicam escopo por órgão ou permissão `ambito.transversal`. W01 permanece demonstrativa; W04 permanece explicitamente mockada e sem integração com WhatsApp.
- Os grants locais T09–T12 são por view/coluna e incluem leituras auxiliares exigidas pelos triggers. Não concedem `SELECT` geral em `dc`, nem acesso a CPF, descrição de dano, motivo de movimento ou escrita em movimentos imutáveis. Não foram aplicados grants em staging/produção.
- O service worker ignora `/api/` e não armazena navegações; respostas pessoais ou autenticadas não entram em cache offline.
- W04 permanece com dados mockados locais. Não haverá integração com WhatsApp nesta etapa, nem para entrada de relatos (W04) nem para envio de alertas (W03): sem conector, webhook, envio/recebimento de mensagens ou importação para o banco. Publicar um alerta não representa entrega a canal externo. CadÚnico, canais de publicação, armazenamento de produção e fonte operacional de previsão também não estão conectados.

## 3. Modelo de dados existente

### Domínios e entidades principais

| Domínio | Entidades relevantes | Observação |
|---|---|---|
| Eventos e atendimento | `tipo_ocorrencia`, `evento_desastre`, `evento_tipo`, `ocorrencia`, `protocolo`, `historico_protocolo`, `encaminhamento`, `tarefa_atendimento` | Evento coletivo e ocorrência são conceitos distintos. Ocorrência individual pode não ter evento; uma ocorrência pode originar vários protocolos. |
| Pessoas e imóveis | `pessoa`, `familia`, `membro_familia`, `pessoa_vulnerabilidade`, `local`, `imovel`, `residencia_familia`, `familia_ocorrencia`, `pessoa_ocorrencia` | CPF e composição não são pré-requisitos para registrar relato. Dados declarados devem continuar distintos dos verificados. |
| Danos, laudos e arquivos | `dano`, `arquivo`, `ocorrencia_arquivo`, `dano_arquivo`, `vistoria`, `vistoria_arquivo`, `solicitacao_laudo`, `documento_emitido` | Banco guarda metadados e referências; bytes e payloads privados ficam em armazenamento externo. |
| Órgãos e operações | `orgao`, `usuario_interno`, `equipe`, `membro_equipe`, `procedimento_operacional`, `etapa_procedimento` | Usuário e equipe podem ter vínculo temporal e pertencem a um órgão. |
| Estoque e entregas | `fornecedor`, `material`, `deposito`, `movimentacao_estoque`, `item_movimentacao`, `entrega`, `item_entrega`, view `dc.saldo_estoque` | Saldo é derivado das movimentações; movimento e itens precisam ser gravados atomicamente. |
| Território e ambiente | `fonte_dados`, `area_geografica`, `evento_area`, `observacao_ambiental`, `previsao_ambiental`, `abrigo`, `operacao_abrigo`, `acolhimento`, `pessoa_acolhida`, view `dc.ocupacao_abrigos` | Geometrias usam SRID 4326; previsões e observações são fontes diferentes e devem manter procedência/validade. |
| Alertas e publicação | `alerta_publico`, `alerta_area`, `alerta_evento`; views `publico.alertas`, `publico.areas`, `publico.alertas_areas`, `publico.abrigos` | Views públicas filtram conteúdo publicado/válido, áreas publicáveis e abrigos ativos em operação. Não expõem pessoas ou endereços residenciais. |
| Integrações e controle | `sistema_origem`, `lote_importacao`, `registro_externo`, `registro_importado`, `vinculo_importacao`, `consulta_cad_unico`, `perfil_acesso`, `permissao`, `usuario_perfil`, `perfil_permissao`, `auditoria`, `historico_dado` | Ingestão idempotente e auditoria existem no modelo; os conectores, a identidade e a autorização ainda dependem da aplicação. |

Convenções físicas relevantes: IDs UUID; instantes `timestamptz`; quantidades `numeric(18,3)`; geometrias PostGIS SRID 4326. `pg` retorna `numeric` como string por padrão: não converter quantidades fracionárias para ponto flutuante sem regra explícita.

### Integridade e controles já previstos

- FKs usam `ON DELETE RESTRICT`; dados referenciados são corrigidos/desativados, não removidos em cascata.
- Triggers mantêm `atualizado_em`, normalizam CPF, geram auditoria/histórico e protegem registros imutáveis.
- A mudança do estado do protocolo gera `historico_protocolo`; protocolo encerrado/cancelado não pode ter tarefas ou encaminhamentos pendentes. Reabertura requer motivo.
- Ocorrência só pode ser concluída sem protocolos abertos. Vistoria realizada exige equipe, data, conclusões e recomendações.
- Solicitação de laudo atendida exige documento emitido. Emissão exige arquivo disponível e emissor interno ativo; documento e vistoria/solicitação devem pertencer ao mesmo processo/imóvel. Documento emitido é imutável; retificação cria versão substituta.
- Endereços, eventos, anexos e documentos preservam contexto histórico. Dados de origem conflitantes devem ir para revisão, não ser sobrescritos automaticamente.
- Movimentações e itens de estoque são imutáveis e pertencem à mesma transação; estoque exige `READ COMMITTED` e lock transacional global nesta versão. Entregas parciais preservam o planejado e complementações são novas entregas; devolução é outra movimentação.
- Acolhimentos exigem pessoas vinculadas à família e intervalos coerentes. Capacidade de abrigo pode ser excedida para refletir realidade, mas a operação deve ter motivo auditado.
- Consultas CadÚnico distinguem `nao_localizado`, `indisponivel` e `erro`; nenhuma delas, por si só, decide elegibilidade.
- As views públicas são uma fronteira de publicação, não autorização suficiente para as telas internas. `dc` e funções têm privilégios revogados de `PUBLIC`; grants específicos ainda precisam ser administrados.

## 4. Mapeamento das telas para o modelo

| Tela/rota | Leitura/escrita pretendida | Entidades e lacunas a resolver |
|---|---|---|
| W01 `/` — Painel | Leitura agregada de métricas, alerta atual, recuperação, protocolos recentes e relatos recentes. | `ocorrencia`, `protocolo`, `historico_protocolo`, `familia_ocorrencia`, `entrega`, `item_entrega`, `movimentacao_estoque`/`saldo_estoque`, `alerta_publico`, `registro_importado`. Definir período, denominadores e estado de cada contador; nenhuma contagem do mockup ou relato demonstrativo W04 pode ser tratada como dado real. |
| W02 `/mapa-previsao` | Ler apenas áreas, abrigos e alertas publicados nas views públicas existentes. Previsão explicitamente indisponível. | Usa `publico.areas`, `publico.abrigos`, `publico.alertas` e `publico.alertas_areas`; decisão aprovada: não criar view/migration nova nem apresentar previsão demonstrativa como oficial sem fonte/publicação autorizada. |
| W03 `/alertas/novo` | Criar/editar rascunho, associar áreas/evento e publicar, substituir ou retirar com autorização. | `alerta_publico`, `fonte_dados`, `alerta_area`, `alerta_evento`, `area_geografica`, `evento_desastre`, `usuario_interno`, `auditoria`. Severidade aprovada: Informativo→`informativo`, Atenção→`atencao`, Severo→`alerta`, Extremo→`emergencia`. Publicação não envia mensagens. |
| W04 `/relatos-whatsapp` | Exibir dados demonstrativos mockados. Não integra WhatsApp nem grava relatos no banco nesta etapa. | Manter os exemplos em `src/data/*-demo.ts`, identificados como demonstração. Não criar conector, webhook, endpoint de ingestão nem converter os exemplos em ocorrências, pessoas ou famílias reais. Uma integração futura exigirá solicitação e planejamento próprios; então deverão ser avaliados `lote_importacao`, `registro_externo`, `registro_importado`, `vinculo_importacao`, `ocorrencia`, `pessoa`, `familia`, `familia_ocorrencia`, `pessoa_ocorrencia`, `arquivo` e `consulta_cad_unico`. |
| W05 `/entregas-recursos` | Leitura por escopo; operações autenticadas de cadastro de material, entrada, transferência, planejamento, realização, cancelamento e devolução; comprovante privado com revisão. | Usa `entrega`, `item_entrega`, `movimentacao_estoque`, `item_movimentacao`, `saldo_estoque`, `material`, `deposito`, `fornecedor`, `equipe`, `orgao`, `tarefa_atendimento`, `pessoa_ocorrencia`, `arquivo`. Saldo nunca é editado diretamente; cadastro de fornecedores/equipes/órgãos é somente leitura. |
| W06 `/mapeamento-danos` | Leitura histórica agregada por evento/bairro/categoria/procedência; registrar dano verificado com autoria. | Usa `evento_desastre`, `ocorrencia`, `dano`, `imovel`, `local` e protocolos no escopo. Decisão aprovada: só publicar grupos com pelo menos cinco imóveis distintos e suprimir grupos menores/subtotais inferíveis. |
| W07 `/protocolos-laudos` | Listar, filtrar e ordenar protocolos por tipo, status, órgão e próximo prazo. | `protocolo`, `ocorrencia`, `tipo_ocorrencia`, `encaminhamento`, `tarefa_atendimento`, `vistoria`, `solicitacao_laudo`, `documento_emitido`. `protocolo` não tem coluna de prazo: decidir qual ação aberta determina o próximo prazo e como tratar prazos vencidos/sem prazo. Mapear categorias da UI a códigos do catálogo sem filtros textuais frágeis. |
| W08 `/protocolos-laudos/[id]` | Exibir solicitação, linha do tempo, órgãos e documentos; registrar vistoria, emitir laudo e encaminhar com permissão. | `protocolo`, `historico_protocolo`, `ocorrencia`, `pessoa`, `familia_ocorrencia`, `pessoa_ocorrencia`, `imovel`, `local`, `consulta_cad_unico`, `vistoria`, `solicitacao_laudo`, `documento_emitido`, `encaminhamento`, `tarefa_atendimento`, `orgao`, `arquivo`. Definir a composição da linha do tempo com eventos persistidos; não inferir atividade/autor. CPF, contato, CadÚnico e fotos precisam de autorização específica e acesso auditável. |
| Comunidade `/comunidade` | Futuras leituras públicas de alertas/mapa/abrigos e eventual pedido/autosserviço. | Usar somente views públicas aprovadas e APIs públicas com validação/limite de requisições. A rota atual é institucional, sem formulário de relato, protocolo ou banco. Definir identidade e consentimento antes de submissões públicas. |

## 5. Regras de negócio que a aplicação deve consolidar

### Identidade, ocorrência e protocolo

1. `tipo_ocorrencia` classifica a situação; `ocorrencia.classificacao` informa se o atendimento é natural ou individual. Não deduzir classificação somente pelo tipo.
2. Uma ocorrência individual pode existir sem evento. Protocolo é processo da ocorrência; número de protocolo (`protocolo.numero`) é único e imutável. A geração do número deve ser definida no servidor e concorrente-segura; não usar o UUID como número de exibição nem gerar no navegador.
3. Declarado, importado e verificado são estados de procedência distintos. CPF é opcional; nomes/endereço semelhantes não autorizam mesclar pessoas. Conflitos vão para revisão.
4. Estado exibido em cada tela deve ser uma tradução explícita do código persistido, não texto livre duplicado. Transições inválidas devem ser rejeitadas com explicação, mantendo `historico_protocolo` e auditoria na mesma transação.
5. O prazo W07 não é atributo de `protocolo`. Aprovar uma regra canônica: por exemplo, próxima data de tarefa, encaminhamento ou vistoria ainda aberta, com precedência definida. Sem prazo deve aparecer como tal; não gravar um prazo redundante antes dessa decisão.
6. Para filtros W07, aprovar uma tabela de correspondência entre rótulos e códigos de `tipo_ocorrencia`/presença de `solicitacao_laudo`. Em particular, “Moradia irregular e laudos” combina tipo de ocorrência e processo de laudo; não presumir que sejam sinônimos.
7. Linha do tempo W08 deve ser montada a partir de `historico_protocolo` e registros com data/autoria (`tarefa_atendimento`, `encaminhamento`, `vistoria`, `solicitacao_laudo`, `documento_emitido`, consultas). Se uma etapa relevante não tiver fonte persistida/auditável, decidir se ela é dispensável ou requer migração antes de exibi-la como fato.

### Vistorias, laudos e órgãos

1. Agendar e realizar vistoria são comandos diferentes. Agendamento usa `vistoria.agendada_em` e estado `agendada`; conclusão exige equipe, horário realizado, conclusões e recomendações. O fluxo não deve marcar vistoria como realizada só ao abrir um formulário.
2. Emitir laudo requer solicitação deferida/atendida conforme regra do banco, vistoria realizada quando vinculada, emissor ativo/autorizado e arquivo privado disponível. A emissão atende a solicitação pelo trigger; retificações são novas versões imutáveis.
3. Encaminhamento grava órgão destinatário, motivo, responsável, prazo e estado. Não encerrar protocolo com tarefas/encaminhamentos em aberto. Cancelamentos e reaberturas exigem motivo.
4. “Órgãos envolvidos” deve vir dos encaminhamentos/tarefas e seus estados, não de uma lista fixa no frontend. Definir se “responsável” no painel é o órgão coordenador, destinatário do encaminhamento ou ambos.

### Importação, pessoas e CadÚnico

1. **Escopo atual:** W04 usa somente dados mockados locais, sem chamadas a serviços externos e sem persistência no PostgreSQL. Os exemplos não podem alimentar indicadores ou fluxos operacionais como se fossem relatos reais.
2. **Integração futura, fora do escopo atual:** se solicitada, registrar lote, chave externa, tipo do objeto, versão/hash e payload em armazenamento privado. Reenvio da mesma versão deve ser idempotente; mesma versão com conteúdo divergente deve ir para revisão, nunca ser sobrescrita silenciosamente.
3. Nessa integração futura, `registro_importado.situacao` deve cobrir recebimento/processamento/revisão/erro. Não usar esse campo para “sem triagem”, “triado” ou estado de entrega.
4. Preservar separação entre mensagem externa e ocorrência operacional: uma mensagem pode não virar ocorrência, várias mensagens podem referir à mesma ocorrência e uma nova versão não deve duplicar o atendimento.
5. Criar `vinculo_importacao` para cada entidade criada/atualizada/vinculada. Reprocessar e atualizar deve ocorrer em transações pequenas e idempotentes.
6. CadÚnico só pode ser consultado após definição de contrato, autorização institucional e permissão `cadunico.consultar`. `indisponivel` não significa `nao_localizado`; nenhuma resposta decide benefício automaticamente.
7. Consultas de CPF, contatos, vulnerabilidade, resposta CadÚnico e anexos requerem permissões específicas. Acesso a dados completos deve registrar evento de auditoria sem copiar valores sensíveis para logs gerais.

### Alertas, mapas e dados públicos

1. O mapeamento institucional aprovado é Informativo→`informativo`, Atenção→`atencao`, Severo→`alerta`, Extremo→`emergencia`.
2. Rascunho, publicação, retirada e correção são operações diferentes. Publicar exige área, fonte, validade e publicador autorizado. Conteúdo publicado não é editado: publicar substituto e manter vínculo/auditoria.
3. **Escopo atual:** não há envio real por WhatsApp ou outros canais; estados exibidos em demonstrações não comprovam entrega. Uma integração futura com site, WhatsApp, SMS ou outros canais só pode ser considerada concluída após confirmação do serviço externo e deve ser planejada em tarefa própria.
4. W02 usa somente as views públicas existentes `publico.areas`, `publico.abrigos`, `publico.alertas` e `publico.alertas_areas`; não lê ocupação/excedente nem previsão. Não criar view/migration adicional nesta tarefa.
5. Não expor ponto de residência, contatos, CPF, danos identificáveis, anexos privados ou vulnerabilidades. Em W06, grupos e subtotais que não atinjam o mínimo de cinco imóveis distintos são suprimidos.
6. Previsão é estimativa e observação é medição; ambas exigem fonte, período de validade e unidade. Não criar previsões, risco por bairro ou geometrias por interpolação sem fonte/serviço aprovado.

### Entregas, estoque, danos e abrigos

1. Saldo vem exclusivamente de `dc.saldo_estoque`. Cabeçalho e itens da movimentação são inseridos na mesma transação, em `READ COMMITTED`; não dividir a gravação entre requisições nem modificar movimento efetivado.
2. Realização de entrega exige recebedor registrado na ocorrência, responsável ativo, comprovante disponível, itens positivos e saída com os mesmos materiais/quantidades. Entrega parcial preserva o planejado; completar requer nova entrega.
3. Devolução é movimento próprio e não pode superar o total efetivamente entregue menos devoluções anteriores. Ajuste contábil não substitui devolução de material entregue.
4. Material não fracionável usa quantidade inteira; unidade/fracionamento não muda depois de movimentação. Mostrar erro de saldo insuficiente sem mascarar falha como sucesso.
5. Dano declarado não equivale a dano verificado. Verificação exige avaliador/data; manter descrição e origem declaradas no histórico. Dados agregados W06 precisam de consulta em lote/SQL e proteção contra reidentificação.
6. Acolhimento registra cada pessoa e seu intervalo. Excedente de capacidade pode ser registrado para refletir a emergência, mas exige `app.motivo` auditado. Fluxos concorrentes de família/acolhimento precisam de transação `SERIALIZABLE` com retentativa controlada; estoque, ao contrário, exige `READ COMMITTED`.

## 6. Arquitetura de integração proposta

1. **UI/PWA:** componentes recebem DTOs tipados da aplicação; nenhum import de `pg`, SQL ou segredo no client component. Remover os arrays demo por domínio, mantendo demonstração somente onde for explicitamente útil e rotulada.
2. **Camada server-only:** criar repositórios SQL parametrizados e serviços de domínio sob `src/lib/` (ou estrutura equivalente existente). Regras/transições ficam nos serviços; componentes não compõem consultas.
3. **Boundary HTTP:** Route Handlers do Next expõem JSON validado para interações de client components e integrações externas. Server Components podem chamar os mesmos serviços server-only diretamente, sem fazer HTTP interno para a própria aplicação.
4. **Transação:** reservar conexão do pool, iniciar transação, definir contexto local do ator (`app.usuario_id`, `app.motivo`, `app.correlacao` e, para integração, `app.sistema_origem_id`), executar toda a unidade de trabalho, antecipar constraints diferidas quando apropriado, confirmar/rollback e sempre liberar a conexão. Nunca guardar contexto `app.*` em sessão persistente ou fora da transação.
5. **Autorização:** validar sessão e usuário interno ativo, permissão por ação/recurso e escopo por órgão/equipe/encaminhamento em toda leitura e escrita. Default deny. O cadastro de perfis/permissões não aplica esse controle sozinho; não há RLS definido no schema atual.
6. **Privilégios:** distinguir proprietário de migrações, login da aplicação interna e leitor público read-only. Não usar o proprietário/migrator como `DATABASE_URL` operacional. Configurar grants mínimos explicitamente; confirmar no ambiente autorizado antes de criar/revogar qualquer papel.
7. **Dados públicos:** expor somente views `publico.*` aprovadas, usando credencial read-only isolada sempre que possível. PII e endpoints internos nunca entram no cache offline do service worker.
8. **Contratos:** validar body, query e path no servidor; serializar datas em ISO-8601 com fuso definido (Pelotas/America/Sao_Paulo na apresentação), UUID e decimais sem perda. Mapear SQLSTATE/invariantes para 400/401/403/404/409/422/500 apropriados; nunca devolver SQL, stack trace, CPF, payload ou erro de driver ao cliente.
9. **Auditoria e observabilidade:** toda escrita com ator real, correlação e motivo obrigatório quando a regra exigir; auditoria de leituras sensíveis também no serviço. Logs devem conter IDs/códigos de erro e correlação, não conteúdo pessoal, tokens, payloads ou URLs assinadas.
10. **Erros/retentativas:** repetir somente falhas transacionais reconhecidas como serialização/deadlock e operações idempotentes; nunca retentar indiscriminadamente uma publicação, envio de canal, upload ou entrega.

### Contratos HTTP sugeridos

Os nomes finais podem ser ajustados na tarefa de arquitetura, preservando a divisão público/interno. W04 não terá endpoint de relatos nem webhook nesta etapa; a tela permanece baseada nos dados mockados locais.

| Área | Leituras | Comandos |
|---|---|---|
| Saúde | `GET /api/health/db` (já existe; manter sem consulta de dados) | — |
| Painel e relatórios | `GET /api/interno/dashboard/resumo` | — |
| Protocolos | `GET /api/interno/protocolos`, `GET /api/interno/protocolos/:numero` | comandos explícitos para transição, tarefa, encaminhamento, agendamento/realização de vistoria |
| Laudos/arquivos | `GET /api/interno/protocolos/:numero/documentos` | upload privado, emissão/retificação autorizada |
| Alertas | `GET /api/interno/alertas` | rascunho, revisão, publicação, retirada e substituição em comandos separados |
| Entregas/estoque | `GET /api/interno/entregas`, `/estoque`, `/equipes`, `/orgaos`, `/fornecedores` | planejar/realizar entrega, entrada/transferência/devolução, cada qual transacional |
| Danos e mapas | `GET /api/interno/eventos/:id/danos`, `/areas`, `/previsoes` | registrar dano/vistoria conforme permissão |
| Comunidade | `GET /api/publico/alertas`, `/areas`, `/abrigos` | eventual submissão pública só após definir autenticação/consentimento, antiabuso e revisão |

Listagens devem ter filtros validados, paginação/cursor e limite máximo. Não retornar todos os registros para filtrar no navegador.

## 7. Plano de execução em tarefas

Cada tarefa abaixo deve ser aberta e implementada separadamente, conforme o usuário solicitar. As dependências indicam a ordem segura; tarefas de domínio podem ser priorizadas depois da fundação.

| ID | Tarefa | Dependências | Entrega e critério de aceite |
|---|---|---|---|
| T00 | Confirmar ambiente e estado real do banco | Nenhuma | **Concluída no banco local:** versão, schemas, migrations/checksums e grants foram inspecionados; 001–007 foram aplicadas depois de autorização explícita, sem editar os arquivos. Backup não foi verificado e o banco local não representa aprovação de produção. |
| T01 | Decidir contratos e semântica operacional | T00 | **Decisões aprovadas:** credenciais locais de usuário/senha; cadastro cria operador somente na organização de testes e concede perfil somente de leitura; negar por padrão; escopo no órgão do operador e `ambito.transversal` para ampliar; sem exposição de PII, CadÚnico ou arquivos em W08. |
| T02 | Implementar autenticação e autorização interna | T01 | **Implementada localmente:** Auth.js Credentials, hash scrypt, cadastro somente leitura em `usuario_interno`, sessão de 8 horas, autorização por permission code, escopo de órgão nas consultas e navegação protegida. Migrations 008–010 e grants mínimos foram aplicados no banco local; criação de credenciais e validação ponta a ponta ainda pendentes. |
| T03 | Criar fundação de acesso a dados e transações | T00, T01, T02 | **Implementação inicial concluída:** helper de transação read-only, contexto local/correlação, consultas parametrizadas e grants de leitura por coluna para W07/W08. Os grants de escrita restritos de T05–T07 foram concedidos posteriormente no banco local; healthcheck continua sem acesso a dados pessoais. Testes com dados operacionais/staging ainda pendentes. |
| T04 | Integrar leitura de protocolos W07/W08 | T03 | **Implementada:** lista/detalhe server-side, APIs JSON autenticadas, filtros, ordenação, paginação, escopo no SQL, categorias/status/prazo aprovados e ausência de dados fictícios. W08 exclui PII, CadÚnico, endereço completo e arquivos. Testes de aceitação com registros reais permanecem pendentes. |
| T05 | Implementar workflow de protocolo | T04 | **Implementada:** comandos transacionais para situação, atribuição, tarefas e encaminhamentos; controle concorrente por versão, motivo e auditoria, bloqueio de encerramento com pendências, rotas autenticadas e grants limitados por coluna no banco local. Testes ponta a ponta com operadores e protocolos reais ainda pendentes. |
| T06 | Definir e integrar armazenamento privado de arquivos | T01, T03 | **Implementada para desenvolvimento local:** filesystem privado fora de produção, limite de 10 MB, checagem de assinatura/tipo e SHA-256, quarentena, revisão auditada e download privado autorizado. Escolha do usuário: sem exclusão automática até aprovação formal da retenção. Não há antivírus; revisão segura continua obrigatória e provider de produção permanece pendente. |
| T07 | Integrar vistoria e laudo W08 | T05, T06 | **Implementada:** agendamento, cancelamento e conclusão de vistorias; emissão e retificação imutável de laudos condicionadas à solicitação deferida/atendida, vistoria realizada e arquivo disponível; número institucional informado pelo operador. Grants necessários foram concedidos no banco local; homologação funcional com dados autorizados e staging permanece pendente. |
| T08 | Preservar W04 como demonstração mockada | Nenhuma | **Verificada:** exemplos e filtros/CSV permanecem locais e demonstrativos; nenhuma integração, webhook, envio/recebimento, endpoint de ingestão ou gravação operacional foi adicionada. Qualquer integração futura com WhatsApp depende de solicitação e planejamento próprios. |
| T09 | Integrar publicação de alertas W03 | T03, T01 | **Implementação inicial concluída:** rascunho, validação de fonte/evento/áreas/validade, autorização, publicação/substituição/retirada auditadas. Mapeamento de severidade aprovado; nenhum envio externo. Grants mínimos aplicados no banco local; homologação ainda pendente. |
| T10 | Integrar entregas, fornecedores e estoque W05 | T03, T06 | **Implementação inicial concluída:** cadastro de material, entrada, transferência, planejamento, cancelamento, realização, devolução e comprovantes privados; saldo derivado, escopo por órgão, transação READ COMMITTED e lock existente. Cadastro de equipes/órgãos/fornecedores é somente leitura. Grants mínimos aplicados no banco local; homologação ainda pendente. |
| T11 | Integrar danos e histórico W06 | T03, T06 | **Implementação inicial concluída:** agregados por bairro/categoria/procedência com limiar aprovado de cinco imóveis distintos; registro de dano verificado com autor/data/motivo e escopo. Grants mínimos aplicados no banco local; homologação ainda pendente. |
| T12 | Integrar mapa, abrigos e previsões W02 | T03, T01 | **Implementação inicial concluída:** geometria e dados somente das views públicas existentes; previsão marcada indisponível sem fonte oficial. Sem migration/view nova. Grants de leitura aplicados no banco local; homologação ainda pendente. |
| T13 | Integrar resumo operacional W01 | T04, T09, T10, T11 | Indicadores e listas recentes agregados no banco com períodos/denominadores documentados, autorização do operador, paginação e testes de consistência entre contadores e telas. Não usar os dados mockados de W04 como métricas operacionais. |
| T14 | Conectar serviços da comunidade | T09, T12 e decisões de T01 | Expor apenas projeções públicas revisadas. Relato/laudo/autosserviço cidadão é fluxo distinto do painel interno; requer autenticação/consentimento, validação, antiabuso e protocolo de acompanhamento aprovados. |
| T15 | Homologar, observar e liberar gradualmente | T04–T14 | Testes SQL/API/UI, autorização, concorrência, operação de backup/restore, logs sem PII, metas de latência, alertas de falha e plano de reversão compatível com migrações imutáveis. Iniciar em staging com dados sintéticos; produção requer autorização explícita. |

### Resultado de T00–T12

1. A inspeção inicial do container local `database-db-1` encontrou PostgreSQL 18.7/PostGIS 3.7.0 sem os schemas/migrations do projeto. Depois, por autorização explícita, foram aplicadas as migrations 001–007 em transação sem editar os arquivos; foram verificados checksums, 63 tabelas e views públicas, além dos testes SQL de integridade/acesso. Backup/restore continua sem verificação.
2. O papel `nexus_app` não é superusuário; além dos grants de leitura por coluna de T03/T04, recebeu grants de escrita restritos às colunas usadas por T05–T07. Foram verificadas permissões negativas em colunas não autorizadas (`protocolo.numero`, `arquivo.hash_conteudo`) e em escrita de estoque. Não foram criados operadores, protocolos ou arquivos fictícios.
3. Decisões T01 atualizadas: usuário e senha locais; cadastro cria operador na organização de testes com perfil `ocorrencia.ler`, sem permissões de escrita; negar acesso por padrão; restringir protocolo ao órgão do operador, exceto com `ambito.transversal`; categorias W07 `risco_desabamento`, `arvore_em_risco`/`queda_arvore`, `incendio`, `outro`, e “Moradia irregular e laudos” para `moradia_irregular` ou protocolo com solicitação de laudo.
4. Status W07 têm precedência: protocolo encerrado/cancelado; encaminhamento aberto; vistoria agendada para hoje; vistoria agendada; laudo emitido; status do protocolo mapeado. O prazo é a menor data futura entre tarefa pendente/em execução, encaminhamento aberto e vistoria agendada; sem data futura, “Sem prazo”.
5. Login OIDC e login de simulação foram substituídos por usuário/senha via Auth.js Credentials. A senha é armazenada como hash scrypt; novos usuários recebem apenas a permissão `ocorrencia.ler` na organização de testes. A migration 010 restringe a criação ao perfil de leitura, removendo do papel `nexus_app` os INSERTs diretos. Migrations 008–010 e grants mínimos foram aplicados no banco local; não foi criada uma credencial de teste. O storage local não é adequado à produção, não executa antivírus e não apaga arquivos automaticamente; provider e retenção formais seguem pendentes.
6. W03/W05/W06/W02 têm implementação inicial no código. As decisões sobre severidade, limiar de privacidade e views públicas foram aprovadas; migrations não foram editadas. Grants T09–T12 foram aplicados ao papel `nexus_app` no banco local e verificadas consultas de leitura/negação de colunas sensíveis, sem inserir dados. Homologação de escritas com usuários/dados autorizados continua pendente. T10 usa o armazenamento privado local existente, ainda inadequado para produção.

## 8. Decisões que bloqueiam escritas reais

1. Qual servidor/banco é o alvo autorizado, sua versão e se as migrations 001–007 estão instaladas sem checksum divergente?
2. Qual provedor de identidade será usado para operadores? Como usuários são associados a `dc.usuario_interno` e órgãos/equipes? Haverá usuários externos para `/comunidade`?
3. Qual papel/login de aplicação já existe e quais grants possui? Quem administra os grants sem usar o proprietário de migrações?
4. Qual é a definição operacional de “prazo mais próximo”, “aguarda órgão”, “triado” e dos filtros W07? Há prazo em tarefas/encaminhamentos ou deve haver nova entidade/regra?
5. **Resolvido:** severidade W03: Informativo→`informativo`, Atenção→`atencao`, Severo→`alerta`, Extremo→`emergencia`.
6. Para integrações futuras, quais APIs/contratos oficiais existem para CadÚnico, previsão meteorológica, envio de alertas e armazenamento de anexos, e quem autoriza cada acesso? WhatsApp está fora do escopo atual e permanece representado por dados mockados.
7. Quais campos de W08 podem ser vistos por atendimento, coordenação, equipe técnica e logística? Por quanto tempo guardar CPF, consultas, fotos, payloads e histórico?
8. **Resolvido para T11/T12:** W06 suprime grupos/subtotais com menos de cinco imóveis distintos; W02 usa somente as views públicas existentes, sem previsão oficial ou migration/view adicional. Política de ocupação pública e fonte oficial de previsão continuam pendentes.
9. Como registrar eventos que aparecem na linha do tempo mas não são estados do protocolo (comunicação ao cidadão, triagem, consulta externa)? Quais são fatos obrigatórios e seus autores?
10. Qual ambiente de staging e rotina de backup/restore serão usados para validar migrações? O acesso ao banco de produção fica fora das tasks sem aprovação explícita.

## 9. Estratégia de testes e liberação

- **Antes da integração:** registrar baseline do banco, grants, versão/checksums e contratos; não executar migração no alvo durante a etapa de planejamento.
- **Unidade:** validar transições, filtros, regras de serialização, mapeamento de catálogos e transformação de dados sem dependência de rede.
- **Banco real isolado:** rodar `python database/manage.py test` e, com privilégios próprios, `python database/tests/concurrency.py` em banco descartável. Complementar concorrência de família/abrigos, limites de autorização e fluxos que a suíte atual não cobre.
- **APIs:** testar usuário anônimo, perfil sem permissão, órgão fora do escopo, PII mascarada, leituras auditadas, idempotência e mapeamento de constraints para erros compreensíveis.
- **Fluxos ponta a ponta:** W07→W08; W04 permanece em modo demonstrativo, sem ingestão ou persistência; W08→vistoria→documento; W03 rascunho→publicação; W05 entrega parcial→devolução; W06 dano declarado→verificado; views públicas sem campos privados.
- **PWA:** confirmar que `/api/` e conteúdo autenticado não são armazenados pelo service worker; só conteúdo público aprovado pode ter estratégia offline explícita.
- **Staging:** restaurar backup/clone autorizado, aplicar apenas migrações aditivas revisadas, medir consultas/locks, validar monitoramento e procedimentos de recuperação.
- **Produção:** deploy progressivo, inicialmente leitura, acompanhar erros/latência e só então habilitar escritas por domínio/perfil. Migrações aplicadas são tratadas como imutáveis; correções vêm por nova migração ou compensação operacional revisada.

## 10. Critérios globais de pronto

- Nenhum componente cliente acessa diretamente o PostgreSQL e nenhum segredo aparece no bundle, logs ou repositório.
- Toda rota privada exige autenticação, permissão e escopo; o acesso padrão é negado.
- Cada escrita respeita constraints e contexto de auditoria; mutações críticas são atômicas e idempotentes quando repetíveis.
- Nenhum número fictício, dado pessoal de demonstração ou geometria ilustrativa é persistido como dado real.
- Erros de validação, conflito, indisponibilidade externa e falha do banco são distintos e visíveis sem respostas de sucesso falsas.
- Publicação só usa projeções aprovadas; documentos e anexos privados não têm URLs públicas permanentes.
- Backups, restauração, migrações, testes de concorrência, retenção e resposta a incidente estão aprovados antes da entrada em produção.
