# NEXUS · Defesa Civil de Pelotas

Sistema web da Defesa Civil de Pelotas, com uma área pública para a comunidade. O frontend inicial usa Next.js, oferece um PWA instalável e conecta ao PostgreSQL existente exclusivamente pelo servidor Next.js.

O menu **Cadastrar** em `/cadastros` centraliza eventos, fontes, depósitos, materiais, fornecedores, órgãos, abrigos e tipos de ocorrência. Equipes não são cadastradas. Os formulários exigem `cadastro.gerenciar`. O [fluxo de remessas por código](docs/remessas.md) descreve execução temporária no mobile, acompanhamento do cidadão, reserva/retirada de estoque e configuração do conector WhatsApp.

## Executar o frontend

Requisitos: Node.js 20+ e acesso a uma instância PostgreSQL já configurada.

```sh
npm install
cp .env.example .env.local
```

Edite `.env.local` com os dados de conexão do PostgreSQL existente e inicie o Next.js:

```sh
npm run dev
```

A aplicação fica em `http://localhost:3000`. Gere um `AUTH_SECRET` exclusivo para o ambiente (`openssl rand -base64 32`) e configure `AUTH_URL`. O endpoint `GET /api/health/db` executa `SELECT 1` usando a conexão do servidor; sem `DATABASE_URL` responde com status `503`. O navegador nunca recebe credenciais nem se conecta diretamente ao banco.

O PWA publica o manifesto em `/manifest.webmanifest` e registra `public/sw.js`. Navegações e APIs sempre usam a rede e não são armazenadas em cache; apenas recursos estáticos públicos podem usar o cache como fallback offline. Telas autenticadas não ficam disponíveis offline.

Para autenticação local no banco, aplique a migração `008_login_local.sql`, configure `AUTH_LOCAL_LOGIN=true` e `AUTH_DEMO_LOGIN=false` em `.env.local` e mantenha `AUTH_SECRET` e `DATABASE_URL` configurados. `/login` passa a aceitar usuário e senha, vinculados ao cadastro interno e às permissões reais. Cinco falhas bloqueiam a credencial por 15 minutos. OIDC continua disponível para ambientes institucionais.

O comando `node --env-file=.env.local scripts/create-admin.mjs admin` recebe a senha pela entrada padrão, cria o órgão e o perfil administrativo quando necessário e vincula as permissões cadastradas. Se a conta já existir, redefine sua senha. Execute com uma conexão autorizada a gerenciar usuários e perfis; a aplicação de execução só precisa de `SELECT` e `UPDATE` em `dc.credencial_local`, além dos grants operacionais documentados abaixo. Senhas são armazenadas com scrypt; o arquivo `.env.local` e o diretório `.local/` são ignorados pelo Git.

Nesta instalação, a instância PostgreSQL persistente fica em `.local/postgres`, com binários em `.local/pgsql` e porta `55440`, restrita a `127.0.0.1`. Após reiniciar a máquina, inicie-a com `& ./.local/pgsql/bin/pg_ctl.exe -D ./.local/postgres -l ./.local/postgres.log -w start` antes de `npm run dev`. O arquivo privado `.local/database.env` guarda a conexão de manutenção e deve permanecer local.

O VLibras Widget é carregado globalmente após a página ficar interativa, em todas as rotas. A tradução em Libras depende de conexão com a internet para carregar o serviço oficial.

O painel inicial (`/`) segue o mockup W01 e usa valores explicitamente fictícios em `src/data/dashboard-demo.ts`; não são dados lidos do PostgreSQL. A tela W02 em `/mapa-previsao` consulta as views públicas existentes de áreas, abrigos e alertas. Previsão aparece como indisponível até existir uma fonte/publicação autorizada; nenhum dado demonstrativo é apresentado como oficial. A página comunitária inicial segue disponível em `/comunidade`.

W03 em `/alertas/novo` salva rascunhos e permite publicar, substituir ou retirar alertas com as permissões e validações correspondentes. A publicação não envia mensagens: WhatsApp/SMS e outros canais continuam fora da integração, e prévias locais não representam entrega.

A tela de relatos do WhatsApp W04 está disponível em `/relatos-whatsapp`. Filtros, seleção de relato e exportação CSV funcionam sobre exemplos fictícios locais; WhatsApp, CadÚnico, dados completos, entregas e protocolos ainda não estão integrados.

A tela W05 em `/entregas-recursos` permite preparar entregas, liberar remessas com códigos de execução e acompanhamento, consultar o histórico e registrar cancelamentos, substituição de executor e devolução integral. O trabalhador usa **Realizar entrega** no mobile e o cidadão acompanha em **Meus pedidos**. As migrações `010` e `011` adaptam o banco; o conector WhatsApp exige configuração no backend.

O controle em `/estoque` usa o PostgreSQL configurado em `DATABASE_URL`. Operadores autorizados podem cadastrar materiais, registrar entradas e transferir estoque entre depósitos do próprio órgão. O saldo vem de `dc.saldo_estoque`, nunca é editado diretamente; saídas, entrega e devolução são registradas como movimentos imutáveis em transações `READ COMMITTED`.

As APIs de estoque/entregas exigem sessão real, permissão específica e escopo por órgão; a sessão simulada não pode gravar dados ou acessar arquivos. Não há criação automática de usuários, depósitos, fornecedores, protocolos ou dados de exemplo.

W06 em `/mapeamento-danos` consulta ocorrências e danos do evento selecionado e permite registrar danos verificados com autoria, avaliação e motivo. Os agregados agrupam por bairro/categoria/procedência e suprimem grupos com menos de cinco imóveis distintos; não exibem endereços ou descrições individuais.

A tela de protocolos e laudos W07 está disponível em `/protocolos-laudos` e lê protocolos individuais do PostgreSQL no servidor, com filtros de categoria, ordenação e paginação. Os endpoints `GET /api/interno/protocolos` e `GET /api/interno/protocolos/[numero]` oferecem as leituras autenticadas. Criar e alterar protocolos permanece desabilitado.

A tela W08 `/protocolos-laudos/[id]` carrega somente protocolos visíveis ao órgão do operador (ou ao operador com `ambito.transversal`). Exibe bairro, status, prazo, órgãos e fatos auditáveis; não consulta nem exibe CPF, contato, endereço completo ou CadÚnico. Operadores reais com as permissões correspondentes podem executar o workflow, gerenciar vistorias/arquivos e emitir laudos; sessões simuladas são somente leitura e não acessam arquivos.

### Login institucional

A autenticação institucional usa OIDC genérico via Auth.js. Configure no servidor `AUTH_OIDC_ISSUER`, `AUTH_OIDC_CLIENT_ID` e `AUTH_OIDC_CLIENT_SECRET`; o callback local é `http://localhost:3000/api/auth/callback/nexus-oidc`. O issuer deve usar HTTPS, exceto HTTP em loopback durante desenvolvimento. Sem configuração completa, o provedor permanece desativado e as páginas internas continuam protegidas.

O acesso é negado por padrão. Um administrador deve criar/vincular manualmente um usuário interno ativo e seus perfis no banco. O valor de `dc.usuario_interno.identificador_autenticacao` deve ser exatamente `<issuer normalizado>|<sub OIDC>`; a aplicação não cria usuários automaticamente. O operador precisa da permissão `ocorrencia.ler` ou `protocolo.gerenciar` para W07/W08. `ambito.transversal` habilita a consulta além do órgão associado; sem essa permissão, a consulta restringe os resultados ao órgão do operador.

Para o hackathon, defina `AUTH_DEMO_LOGIN=true` no `.env.local` e reinicie o Next.js. Em desenvolvimento, o acesso interno será aberto diretamente como operador simulado, sem passar pela tela de login ou criar uma sessão Auth.js. A interface exibe um aviso persistente; operações de escrita e arquivos ficam bloqueados e as telas de protocolos retornam vazias, sem consultar dados reais. Esse modo só é habilitado quando `NODE_ENV` não é `production`; não representa autenticação nem deve ser usado para validar acesso a dados reais. Remova a variável ao terminar a demonstração.

### Workflow, vistorias e arquivos privados

W08 permite alterar a situação do protocolo, atribuir responsável, abrir/concluir tarefas, encaminhar a outro órgão e acompanhar os estados com controles de versão. Encerrar/cancelar exige motivo e não é permitido com tarefas ou encaminhamentos pendentes; alterações concorrentes retornam `409`. Escritas são negadas na identidade simulada.

Agendamento e realização de vistoria exigem `vistoria.gerenciar`; emissão/retificação imutável de laudo exige `documento.emitir`, solicitação deferida/atendida, vistoria realizada e arquivo disponível. Números institucionais de laudo são informados pelo operador; o sistema não inventa numeração oficial.

O armazenamento atual é filesystem privado local somente fora de produção: por padrão `.nexus-private-files/`, ou o diretório definido em `NEXUS_PRIVATE_STORAGE_PATH`. O caminho não pode estar sob `public/`; diretórios/arquivos usam permissões `0700`/`0600`, nomes armazenados são UUID opacos e bytes são verificados por assinatura e SHA-256. Uploads aceitam PDF, JPEG ou PNG até 10 MB e ficam em quarentena (`dc.arquivo.situacao='recebido'`) até revisão autorizada e auditada; a aplicação não executa antivírus, portanto a revisão segura deve ocorrer antes de liberar o arquivo. Downloads só são servidos como anexo, sem cache e após autorização por órgão/permissão. Não há exclusão automática: a política formal de retenção segue pendente e os arquivos locais devem ser protegidos/backupados operacionalmente. O provider local é inadequado para produção/múltiplas instâncias; configure outro provider antes de habilitar uploads em produção.

No banco local, grants adicionais de leitura e escrita foram aplicados para T05–T12 somente nas colunas necessárias; as migrations do projeto não foram alteradas. O bloco SQL abaixo documenta T05–T07; os grants T09–T12 ficam descritos mais adiante. Para repetir em outro ambiente, confira o esquema e aplique os grants como administrador do banco, sem usar o login da aplicação.

Os elementos compartilhados do painel — cartões, cabeçalhos, botões, status, barras de progresso e campos — ficam em `src/components/dashboard/ui.tsx`; tabelas e filtros reutilizáveis ficam em `src/components/dashboard/`.

## Banco de dados

O PostgreSQL/PostGIS existente e sua documentação estão em [`database/README.md`](database/README.md). Este frontend não cria bancos, não executa migrações no startup e não altera schemas ou dados operacionais. Configure uma conta de aplicação com os privilégios mínimos necessários; o endpoint de verificação precisa apenas abrir uma conexão e executar `SELECT 1`.

### Credenciais locais da aplicação

O acesso local usa o papel PostgreSQL `nexus_app`, separado do proprietário/superusuário `defesa_civil`. A senha foi gerada aleatoriamente e está somente em `.env.local`, arquivo ignorado pelo Git e com permissão restrita. Não copie o segredo para `.env.example`, documentação, logs ou commits. Em outros ambientes, injete `DATABASE_URL` por um gerenciador de segredos.

Para T03/T04, `nexus_app` recebeu `CONNECT`, `USAGE` em `dc` e grants `SELECT` por coluna estritamente necessários a autenticação e leitura de W07/W08. T05–T07 usam `INSERT`/`UPDATE` por coluna e leituras auxiliares. T09–T12 receberam grants locais por coluna para alertas, estoque/entregas e danos, mais `USAGE`/`SELECT` somente nas views públicas existentes. Não há `SELECT` geral em `dc`; CPF, contatos, descrições de dano e motivo de movimento não são concedidos para esses fluxos. O nome da pessoa recebedora é acessível somente às operações server-side de entrega autorizadas. O armazenamento de arquivos exige que o servidor leia chave opaca/hash para validar integridade; esses valores nunca são retornados ao cliente. Não há `UPDATE`/`DELETE` em movimentos de estoque. O escopo por órgão continua obrigatório no serviço; os grants não limitam linhas. Nenhum grant T09–T12 foi aplicado em staging/produção. O papel ainda herda privilégios padrão de `PUBLIC` no banco e no schema `public` (incluindo `TEMP`); eles não foram revogados globalmente. Nunca use `defesa_civil` como `DATABASE_URL`.

O acesso local foi provisionado sem editar as migrations. As consultas de leitura de T09–T12 foram verificadas com `nexus_app`, e permissões sensíveis/imutáveis foram verificadas como negadas. Não foram criados dados operacionais para testar escritas; valide-as em staging com dados autorizados antes de liberar o uso. O bloco seguinte registra os grants T03–T07 já aplicados. Para outro ambiente, primeiro confirme que a versão instalada contém exatamente as tabelas e colunas:

```sql
GRANT CONNECT ON DATABASE defesa_civil TO nexus_app;
GRANT USAGE ON SCHEMA dc TO nexus_app;
GRANT SELECT (id, orgao_id, ativo, identificador_autenticacao, nome_exibicao)
  ON dc.usuario_interno TO nexus_app;
GRANT SELECT (id, nome, sigla, ativo) ON dc.orgao TO nexus_app;
GRANT SELECT (usuario_id, perfil_id) ON dc.usuario_perfil TO nexus_app;
GRANT SELECT (id, nome, ativo) ON dc.perfil_acesso TO nexus_app;
GRANT SELECT (perfil_id, permissao_id) ON dc.perfil_permissao TO nexus_app;
GRANT SELECT (id, codigo) ON dc.permissao TO nexus_app;
GRANT SELECT (id, numero, ocorrencia_id, aberto_em, responsavel_id, situacao)
  ON dc.protocolo TO nexus_app;
GRANT SELECT (id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, registro_origem_id)
  ON dc.ocorrencia TO nexus_app;
GRANT SELECT (id, codigo, nome) ON dc.tipo_ocorrencia TO nexus_app;
GRANT SELECT (id, bairro) ON dc.local TO nexus_app;
GRANT SELECT (protocolo_id) ON dc.solicitacao_laudo TO nexus_app;
GRANT SELECT (protocolo_id, orgao_id, situacao, prazo) ON dc.encaminhamento TO nexus_app;
GRANT SELECT (protocolo_id, responsavel_id, equipe_id, situacao, prazo)
  ON dc.tarefa_atendimento TO nexus_app;
GRANT SELECT (id, orgao_id, ativo) ON dc.equipe TO nexus_app;
GRANT SELECT (protocolo_id, situacao, agendada_em) ON dc.vistoria TO nexus_app;
GRANT SELECT (id, protocolo_id, tipo, emitido_em)
  ON dc.documento_emitido TO nexus_app;
GRANT SELECT (id, protocolo_id, ocorrido_em, autor_id, situacao_anterior, situacao_nova)
  ON dc.historico_protocolo TO nexus_app;
GRANT SELECT (id, registro_externo_id) ON dc.registro_importado TO nexus_app;
GRANT SELECT (id, sistema_origem_id) ON dc.registro_externo TO nexus_app;
GRANT SELECT (id, nome) ON dc.sistema_origem TO nexus_app;
```

Grants mínimos de T05–T07, a aplicar somente após confirmar que as colunas correspondem à versão do schema:

```sql
GRANT SELECT (id, numero, ocorrencia_id, aberto_em, responsavel_id, situacao,
              atualizado_em, encerrado_em, motivo_encerramento) ON dc.protocolo TO nexus_app;
GRANT UPDATE (responsavel_id, situacao, encerrado_em, motivo_encerramento) ON dc.protocolo TO nexus_app;
GRANT SELECT (id, classificacao, local_id, imovel_id, recebido_em, registro_origem_id, situacao)
  ON dc.ocorrencia TO nexus_app;
GRANT SELECT (id, protocolo_id, orgao_id, responsavel_id, motivo, enviado_em, prazo,
              concluido_em, atualizado_em, situacao, resultado) ON dc.encaminhamento TO nexus_app;
GRANT INSERT (protocolo_id, orgao_id, responsavel_id, motivo, enviado_em, prazo, situacao)
  ON dc.encaminhamento TO nexus_app;
GRANT UPDATE (situacao, concluido_em, resultado) ON dc.encaminhamento TO nexus_app;
GRANT SELECT (id, protocolo_id, encaminhamento_id, etapa_procedimento_id, equipe_id,
              responsavel_id, descricao, prazo, iniciada_em, concluida_em, situacao,
              atualizado_em, criado_em, resultado) ON dc.tarefa_atendimento TO nexus_app;
GRANT INSERT (protocolo_id, encaminhamento_id, equipe_id, responsavel_id, descricao, prazo, situacao)
  ON dc.tarefa_atendimento TO nexus_app;
GRANT UPDATE (situacao, iniciada_em, concluida_em, resultado) ON dc.tarefa_atendimento TO nexus_app;
GRANT SELECT (id, orgao_id, ativo, nome) ON dc.equipe TO nexus_app;
GRANT SELECT (id, orgao_id, ativo, nome_exibicao) ON dc.usuario_interno TO nexus_app;
GRANT SELECT (id, nome, sigla, ativo) ON dc.orgao TO nexus_app;
GRANT SELECT (id, local_id) ON dc.imovel TO nexus_app;
GRANT SELECT (ocorrencia_id, imovel_id) ON dc.dano TO nexus_app;
GRANT SELECT (id, bairro) ON dc.local TO nexus_app;
GRANT SELECT (id, protocolo_id, imovel_id, equipe_id, agendada_em, realizada_em,
              situacao, atualizado_em, criado_em) ON dc.vistoria TO nexus_app;
GRANT INSERT (protocolo_id, imovel_id, equipe_id, agendada_em, situacao) ON dc.vistoria TO nexus_app;
GRANT UPDATE (situacao, realizada_em, conclusoes, recomendacoes) ON dc.vistoria TO nexus_app;
GRANT SELECT (vistoria_id, arquivo_id) ON dc.vistoria_arquivo TO nexus_app;
GRANT INSERT (vistoria_id, arquivo_id) ON dc.vistoria_arquivo TO nexus_app;
GRANT SELECT (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes,
              hash_conteudo, recebido_em, situacao) ON dc.arquivo TO nexus_app;
GRANT INSERT (chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo,
              recebido_em, origem, situacao) ON dc.arquivo TO nexus_app;
GRANT UPDATE (situacao) ON dc.arquivo TO nexus_app;
GRANT SELECT (id, protocolo_id, solicitada_em, imovel_id, situacao) ON dc.solicitacao_laudo TO nexus_app;
GRANT UPDATE (situacao) ON dc.solicitacao_laudo TO nexus_app;
GRANT SELECT (id, protocolo_id, vistoria_id, solicitacao_laudo_id, tipo, numero, versao,
              emitido_em, emissor_id, arquivo_id, substitui_id, atualizado_em)
  ON dc.documento_emitido TO nexus_app;
GRANT INSERT (protocolo_id, vistoria_id, solicitacao_laudo_id, tipo, numero, versao,
              emitido_em, emissor_id, arquivo_id, substitui_id) ON dc.documento_emitido TO nexus_app;
```

O armazenamento local continua desabilitado em `NODE_ENV=production`; não há antivírus nem exclusão automática. A política formal de retenção e o provider para produção continuam pendentes de decisão operacional.

O grant de `SELECT` por coluna limita os campos, não as linhas; por isso a autorização por órgão/transversal precisa permanecer no serviço e ser validada em revisão. Não aplique `GRANT SELECT ON ALL TABLES`, não revogue privilégios de `PUBLIC` globalmente e não use `defesa_civil` como `DATABASE_URL`.

Para rotacionar a senha no container local, abra uma sessão administrativa interativa e use o prompt protegido do `psql`:

```sh
docker exec -it database-db-1 psql -U defesa_civil -d defesa_civil
```

No prompt do `psql`, execute `\password nexus_app`, informe a nova senha e atualize `DATABASE_URL` em `.env.local`. Reinicie o servidor Next.js para carregar a configuração. Não passe senhas como argumento SQL ou na linha de comando.

## Documentação do projeto

1. [Modelo e diagramas ER](docs/modelagem/modelo.md)
2. [Dicionário de dados](docs/modelagem/dicionario.md)
3. [Regras de integridade e acesso](docs/modelagem/regras.md)
4. [Cenários de validação](docs/modelagem/validacao.md)
5. [Design e acessibilidade](design.md)
