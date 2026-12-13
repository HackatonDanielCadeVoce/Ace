# Entregas por código

O menu **Cadastrar** reúne eventos, fontes, depósitos, materiais, fornecedores, órgãos, abrigos e tipos de ocorrência. Equipes e membros deixam de ser cadastrados ou selecionados. Os vínculos anteriores continuam no banco para preservar o histórico; usuários internos representam operadores administrativos, não um cadastro dos trabalhadores que fazem o transporte. Vistorias novas ficam sob coordenação do operador que as agenda.

## Fluxo

1. Em **Entregas de recursos → Nova entrega**, prepare os materiais e quantidades para uma família/protocolo existentes. É possível adicionar vários materiais.
2. Em **Remessas por código**, selecione a entrega, o depósito, o recebedor da família, os WhatsApps do trabalhador e do cidadão e as orientações. Clique em **Liberar remessa e gerar códigos**.
3. O sistema reserva os materiais e cria dois códigos independentes de 24 caracteres, válidos por sete dias. Eles são exibidos uma vez e colocados na fila de WhatsApp. A configuração do conector fica indicada na própria tela; sem conector, copie cada código e envie ao respectivo destinatário.
4. No mobile, o trabalhador abre **Realizar entrega**, informa o código e toca em **Assumir remessa**. Não é criada uma conta de trabalhador. Ao assumir, o código é consumido e a execução fica vinculada à sessão daquele aparelho.
5. **Confirmar retirada e iniciar transporte** registra uma única saída no depósito e libera a reserva correspondente. O saldo mostra quantidade física, reservada e disponível separadamente.
6. **Concluir entrega** exige uma declaração de recebimento e a confirmação de que todos os materiais foram recebidos. A confirmação digital fica vinculada à entrega. A conclusão não gera outra saída de estoque.
7. O cidadão abre **Acompanhar meus pedidos**, informa seu código e recebe a linha do tempo da entrega. Esse acesso permite somente consulta e não depende do login gov.br demonstrativo. Até dez entregas podem ficar vinculadas por cookies privados naquele aparelho. As sessões duram 24 horas; o código do cidadão permite reabertura dentro da validade.

As etapas chegam ao mobile por SSE, com reconexão automática e consulta ao banco a cada dois segundos no servidor. O painel e o estoque atualizam a cada três segundos enquanto estiverem visíveis. Sem conexão, o trabalhador não confirma etapas: elas precisam ser aceitas pelo servidor para evitar execução duplicada e inconsistências de estoque. As APIs privadas não usam cache do service worker; o cache de API anterior é removido.

O cidadão vê situação, materiais, previsão e histórico público da sua entrega. Endereço, nome do recebedor, depósito e orientações ficam no acesso do executor. Descrições detalhadas de problemas ficam no histórico restrito, sem publicação para o cidadão ou no WhatsApp.

## Exceções

- **Informar problema** mantém a situação física da remessa e registra o relato para a administração. O cidadão recebe uma atualização genérica. Uma entrega parcial não deve ser declarada integralmente recebida.
- **Cancelar remessa**, antes da retirada, libera as reservas e cancela a entrega.
- **Registrar devolução integral**, após a retirada e antes da conclusão, exige que o administrador confirme o retorno de todos os materiais ao mesmo depósito. Cria um movimento compensatório ligado à saída e encerra a entrega; repetir a operação é recusado.
- **Substituir códigos / responsável** exige justificativa e permite informar outro WhatsApp. Revoga as sessões e códigos anteriores, cria códigos novos e mantém a saída se os materiais já estiverem em transporte. O novo executor precisa assumir a execução; não há nova retirada.
- A expiração do acesso não desfaz uma reserva ou uma saída física. A administração deve renovar o acesso, cancelar antes da retirada ou registrar o retorno dos materiais, conforme o caso.
- Uma remessa já liberada congela os itens planejados e bloqueia operações legadas que conflitem com seu andamento. Entregas históricas realizadas e suas devoluções continuam disponíveis.

## WhatsApp

O chatbot existente deve disponibilizar um conector de saída. Configure exclusivamente no backend:

```dotenv
MOBILE_APP_URL=https://app.exemplo.rs.gov.br
WHATSAPP_DISPATCH_URL=https://chatbot.exemplo.rs.gov.br/dispatch
WHATSAPP_DISPATCH_TOKEN=segredo-do-conector
```

Execute um processo dedicado:

```sh
node --env-file=.env.local scripts/whatsapp-worker.mjs
```

O worker envia `POST` com `Authorization: Bearer ...`, `Idempotency-Key: <id da notificação>` e JSON `{ "id": "...", "to": "55...", "message": "..." }`. O conector deve deduplicar pelo identificador e responder 2xx somente depois de aceitar a mensagem. O worker não chama um fornecedor de WhatsApp específico e não configura automaticamente o chatbot existente.

O conteúdo da fila é cifrado com AES-GCM derivado de `AUTH_SECRET`; os códigos de acesso ficam somente como SHA-256 na remessa. Não troque `AUTH_SECRET` enquanto houver mensagens pendentes sem preparar a migração da chave. Falhas são registradas sem expor conteúdo ou credenciais e recebem novas tentativas, com intervalo crescente até uma hora. O envio é ordenado por remessa/destinatário. Aceite pelo conector não equivale à confirmação de leitura ou entrega no WhatsApp; recibos do fornecedor não estão integrados.

Em produção, publique `/api/mobile/remessas` e seu stream na mesma origem do mobile, por proxy para o Next.js. Preserve cookies, SSE, HTTPS e `Origin`; desative buffering no stream. O Vite local já encaminha `/api` para `http://127.0.0.1:3000`. O acesso por código não concede sessão administrativa. O backend limita tentativas de código globalmente a 120 por minuto, sem confiar em cabeçalhos de IP enviados pelo cliente.

## Banco e instalação

As migrações `010_remessas.sql` e `011_coordenacao_sem_equipes.sql` acrescentam remessa, itens reservados, eventos imutáveis, fila de WhatsApp, limitação de tentativas, confirmação digital da entrega e coordenação administrativa de vistoria. `dc.reserva_remessa` deriva as reservas ativas. Saídas de outros fluxos não podem consumir materiais reservados. Operações usam o mesmo lock transacional de estoque existente e transações READ COMMITTED.

Após as migrações, conceda os acessos necessários à role da aplicação conforme a instalação:

```sql
GRANT SELECT,INSERT,UPDATE ON dc.remessa TO nexus_app;
GRANT SELECT,INSERT ON dc.remessa_item,dc.remessa_evento TO nexus_app;
GRANT SELECT,INSERT,UPDATE ON dc.notificacao_whatsapp,dc.remessa_tentativa TO nexus_app;
GRANT SELECT ON dc.reserva_remessa TO nexus_app;
-- Para instalações que usam grants por coluna, acrescente as novas colunas:
GRANT SELECT,UPDATE(confirmacao_remessa_id) ON dc.entrega TO nexus_app;
GRANT SELECT,INSERT(responsavel_id) ON dc.vistoria TO nexus_app;
```

Os grants operacionais de estoque, pessoas, entrega e auditoria já documentados no projeto continuam necessários. O worker precisa ler/atualizar a fila e ler os eventos. No ambiente local as duas migrações e os grants já foram aplicados.

Continuam necessários os fluxos de ingresso de ocorrências, famílias e pedidos reais: esta alteração não importa os relatos do WhatsApp nem cria famílias fictícias no banco de uso. A tela existente de laudos continua usando o fluxo anterior; o acompanhamento de recursos é identificado por código emitido pela administração.

## Verificação

`scripts/test-remessas.cjs` exige `TEST_DATABASE_URL` em um banco descartável cujo nome comece com `nexo_test_remessas_`, com todas as migrações aplicadas. Nunca aponte o teste para o banco de uso.

Foram exercitados reserva e saldo disponível, dois executores tentando assumir simultaneamente, consumo do código, sessão do cidadão somente para consulta, sigilo de relatos internos, retirada e conclusão repetidas sem baixa dupla, cancelamento, reemissão em transporte, revogação e devolução integral. Um conector HTTP local verificou decifragem no envio, autenticação, falha 503, nova tentativa e reaproveitamento de `Idempotency-Key`. Os bancos descartáveis foram removidos após os testes.

TypeScript do web e do mobile, ESLint dos arquivos alterados e build do mobile passaram. As telas administrativas e mobile foram abertas no navegador, sem erros JavaScript ou transbordamento horizontal em 390 px. O envio pelo conector real depende da configuração acima.
