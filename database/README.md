# Minuano · PostgreSQL e PostGIS

Para testar com os dados da banca, siga o [guia de execução](../docs/execucao.md). A configuração manual abaixo explica como preparar um banco dedicado.

O banco com as 15 migrações aplicadas contém 71 tabelas em `dc`. O [modelo lógico](../docs/modelagem/modelo.md) descreve as 63 entidades de base. As extensões incluem duas tabelas de credenciais, cinco para remessas e uma para reenvio de laudos. As projeções públicas ficam em `publico` e o controle de migrações em `public.schema_migrations`.

## Conteúdo

| Caminho | Conteúdo |
|---|---|
| `migrations/001_estrutura.sql` | Tabelas, 122 FKs, unicidades, domínios controlados, índices e exclusões temporais |
| `migrations/002_historico_integridade.sql` | Histórico automático, auditoria, validações de processos e documentos |
| `migrations/003_estoque_entregas.sql` | Saldo derivado, proteção contra saídas concorrentes, entregas e devoluções |
| `migrations/004_abrigos_publicacao.sql` | Acolhimentos, ocupação e projeções públicas |
| `migrations/005_catalogos.sql` | Tipos iniciais de ocorrência, vulnerabilidades, perfis e permissões |
| `migrations/006_consistencia_complementar.sql` | Validação das referências após mudanças e proteção de dados históricos |
| `migrations/007_periodos_excedentes.sql` | Períodos residenciais sem duplicação e justificativa de excedentes em abrigos |
| `migrations/008_credenciais_senha.sql` | Senhas dos usuários do cadastro aberto |
| `migrations/008_login_local.sql` | Credencial administrativa e bloqueio temporário |
| `migrations/009_cadastro_leitura.sql` | Órgão de testes e perfil de leitura |
| `migrations/009_permissao_cadastros.sql` | Permissão dos cadastros administrativos |
| `migrations/010_cadastro_leitura_funcao.sql` | Cadastro restrito ao perfil de leitura |
| `migrations/010_remessas.sql` | Execução por código, reservas, histórico e fila de WhatsApp |
| `migrations/011_coordenacao_sem_equipes.sql` | Coordenação de vistorias e notificações por papel |
| `migrations/012_reenvio_laudo_publico.sql` | Chave de reenvio vinculada ao protocolo |
| `manage.py` | Aplicação transacional de migrações com lock e checksum SHA-256; execução dos testes SQL |
| `tests/` | Testes de integridade, acesso, concorrência e controle de migrações |

As cargas de demonstração incluem locais e referências históricas de Pelotas e atendimentos fictícios. IDs são UUIDs, instantes usam `timestamptz`, quantidades usam `numeric(18,3)` e geometrias usam SRID 4326. Os arquivos binários e payloads privados permanecem em armazenamento externo.

## Preparar o servidor

São necessários Python 3.10+, cliente `psql` no PATH e um servidor com PostGIS e `btree_gist` disponíveis. A primeira execução precisa de um usuário capaz de instalar essas extensões e criar os schemas. Execute em um banco novo dedicado ao projeto, usando sempre o mesmo proprietário de migrações.

Opção com Docker Compose, a partir da raiz do repositório:

```powershell
Copy-Item database/.env.example database/.env
# Edite database/.env e defina POSTGRES_PASSWORD antes de continuar.
docker compose --env-file database/.env -f database/compose.yaml up -d --wait
```

O serviço fica acessível somente em `127.0.0.1`, na porta 5433 por padrão, com banco e usuário `defesa_civil`. O volume mantém os dados após reiniciar o container. O Compose inicia o servidor; as migrações são aplicadas explicitamente pelo comando abaixo. Alterar a senha no `.env` não altera a senha de um volume já inicializado.

Se preferir o PostgreSQL já instalado, disponibilize as extensões e crie um banco dedicado:

```powershell
createdb -h 127.0.0.1 -U postgres defesa_civil
```

A configuração do Compose segue a [imagem oficial do projeto Docker PostGIS](https://github.com/postgis/docker-postgis), incluindo o volume `/var/lib/postgresql` para PostgreSQL 18. A instalação local da extensão está descrita na [documentação do PostGIS](https://postgis.net/docs/postgis_installation.html).

## Aplicar as migrações

O papel PostgreSQL `nexus_app` deve existir **antes** das migrações 010 e 012. Em um cluster novo, crie o papel uma vez e informe uma senha exclusiva pelo prompt. Se já existir, valide-o com o administrador do cluster e pule os dois comandos `psql`. O executor ordena pelo nome completo, incluindo os arquivos que compartilham os prefixos 008, 009 e 010.

Exemplo em PowerShell para o servidor do Compose, com a senha do proprietário já configurada em `PGPASSFILE`:

```powershell
$env:PGHOST = '127.0.0.1'
$env:PGPORT = '5433'
$env:PGUSER = 'defesa_civil'
$env:PGDATABASE = 'defesa_civil'
psql -X -v ON_ERROR_STOP=1 -c "CREATE ROLE nexus_app LOGIN"
psql -X -c "\password nexus_app"
python database/manage.py migrate
```

Configure a senha em um arquivo de senhas do libpq (`%APPDATA%/postgresql/pgpass.conf` no Windows), ou indique outro arquivo privado em `PGPASSFILE`. Uma linha tem o formato `host:porta:banco:usuario:senha`. O executor usa `psql -w`, sem prompt interativo, e herda as variáveis `PG*`; não carrega automaticamente `database/.env` nem imprime credenciais. A variável opcional `PSQL` aceita o caminho absoluto do executável.

As migrações pendentes são executadas em uma única transação e serializadas por advisory lock. Falha provoca rollback. Reexecutar o comando ignora versões já aplicadas e confere seus checksums. Após aplicação, mudanças devem ser feitas em uma **nova migração**, sem editar versões existentes. Quebras de linha CRLF/LF são normalizadas no cálculo do checksum. Não há comando de exclusão ou rollback destrutivo automático.

## Permissões do app e do painel

Após as migrações, aplique os scripts abaixo como proprietário do banco. O papel `nexus_app` deve existir e é o usuário configurado no `DATABASE_URL` do servidor.

```bash
psql -v ON_ERROR_STOP=1 -f database/grants_publico_mobile.sql
psql -v ON_ERROR_STOP=1 -f database/grants_web_integracao.sql
```

Para uma **demonstração isolada**, complete com `psql -X -v ON_ERROR_STOP=1 -f database/grants_demo.sql`. Esse script acrescenta permissões para estoque, cadastros, remessas, danos e alertas. Revise cada concessão por serviço em ambientes com dados pessoais. O papel da aplicação acessa inclusive colunas pessoais necessárias ao recebimento de pedidos.

O segundo script habilita os caminhos de login local, leitura de abrigos e gestão de protocolos e laudos. A migração 012 registra a chave de reenvio do app na mesma transação do protocolo. Clientes antigos continuam aceitos. A deduplicação só se aplica a envios que carregam essa chave.

## Contas e dados de exemplo

O login do PostgreSQL é diferente da conta do operador no painel. Configure `.env.local` a partir de [`.env.example`](../.env.example) com o login `nexus_app`, uma chave `AUTH_SECRET` exclusiva, a URL do painel e `AUTH_LOCAL_LOGIN=true`. Para provisionar um operador administrativo, execute `node scripts/create-admin.mjs banca` com uma conexão de manutenção em `DATABASE_URL` **somente para esse processo**. Passe a senha pela entrada padrão. Repetir o comando redefine a senha e reativa a conta.

O cadastro aberto em `/cadastro` recebe apenas `ocorrencia.ler`. O perfil administrativo criado pelo comando recebe as permissões cadastradas. O [script de demonstração](../scripts/preparar-demo.sh) mostra a sequência das sete cargas opcionais. Crie o operador antes delas. Aplique relatos antes de protocolos e estoque. Os exemplos criam atendimentos e um aviso publicado na base local. Nunca execute essas cargas em um banco operacional.

## Escrever dados com integridade

Operações com tabelas associadas devem compartilhar uma transação. Alguns checks são `DEFERRABLE INITIALLY DEFERRED`, permitindo cadastrar família e membros, publicar alerta e áreas ou registrar entrega e saída em conjunto. Para antecipar a validação antes de concluir uma transação:

```sql
SET CONSTRAINTS ALL IMMEDIATE;
```

O backend autenticado informa contexto local à transação; nunca reutiliza esses valores entre requisições:

```sql
BEGIN;
SELECT set_config('app.usuario_id', 'UUID-DO-USUARIO-INTERNO', true);
SELECT set_config('app.motivo', 'Motivo da alteração', true);
SELECT set_config('app.correlacao', 'Identificador da requisição', true);
-- INSERT / UPDATE da operação.
COMMIT;
```

Integrações podem usar `app.sistema_origem_id`. Sem contexto, a auditoria identifica a sessão de banco; em produção, o backend deve fornecer o autor real. `Auditoria` registra ações e campos alterados; `HistoricoDado` preserva valores anteriores nas alterações, em acesso restrito.

Regras operacionais principais:

- Cadastre família e membros antes de confirmar o responsável. Não é necessário CPF para receber um relato.
- Insira cabeçalho e itens de uma movimentação **na mesma transação**, em `READ COMMITTED`. Movimentações não aceitam edição nem novos itens em transações posteriores.
- Para entregas sem remessa, grave recebedor na ocorrência, saída, itens e comprovante disponível; quantidades da saída e da entrega devem corresponder. Na [remessa por código](../docs/remessas.md), a retirada registra a saída e a conclusão usa a confirmação digital. A entrega parcial no fluxo anterior preserva a quantidade planejada; complementação cria outra entrega.
- Devolução é uma nova movimentação e não pode exceder a quantidade efetivamente entregue, descontadas devoluções anteriores. Ajustes compensatórios não substituem devolução de material distribuído.
- O saldo é consultado em `dc.saldo_estoque`. Escritas de estoque são serializadas por um lock transacional global nesta versão; isso evita saldo negativo com requisições simultâneas, mas limita o volume de escrita.
- Abrigos exigem vínculo familiar e períodos compatíveis. `dc.ocupacao_abrigos` informa ocupação e excedente. Capacidade excedida não impede registrar acolhimento real; o operador deve informar o motivo em `app.motivo`.
- Consultas cadastrais distinguem indisponibilidade de ausência de cadastro. Reenvios do chatbot são identificados por sistema, objeto, chave externa e versão; a integração deve reutilizar o resultado existente ou encaminhar conflitos à revisão.

Os campos técnicos `transacao_registro`, `transacao_realizacao` e `transacao_publicacao` são preenchidos por triggers para proteger gravações concluídas. Não são identificadores funcionais ou parte de contratos externos.

## Acesso

O schema `dc` e suas funções não concedem acesso a `PUBLIC`. As views de `publico` contêm somente alertas válidos, áreas publicáveis e abrigos em operação; não expõem pessoas, famílias ou locais residenciais. Um DBA pode criar um papel específico de leitura:

```sql
CREATE ROLE dc_leitura_publica NOLOGIN;
GRANT USAGE ON SCHEMA publico TO dc_leitura_publica;
GRANT SELECT ON ALL TABLES IN SCHEMA publico TO dc_leitura_publica;
```

Vincule esse papel apenas ao login de consulta pública. O proprietário das migrações não deve ser o login da aplicação. Concessões de escrita ao backend devem ser configuradas conforme seus serviços; não conceda escrita direta em auditoria/históricos nem acesso público às tabelas privadas.

Os perfis e permissões cadastrados são **metadados da autorização da aplicação**: não criam usuários PostgreSQL nem implementam RLS por órgão automaticamente. O backend ainda precisa validar identidade, permissões específicas para dados sensíveis e âmbito de órgão/equipe, inclusive na emissão de laudos e no acesso a anexos. O contexto `app.*` pressupõe uma conexão confiável do backend, não conexão direta de cidadãos ao banco.

## Testes

Com as mesmas variáveis de conexão e migrações já aplicadas:

```powershell
python database/manage.py test
python database/tests/concurrency.py
```

O primeiro comando executa fixtures sintéticas e desfaz tudo com rollback. A suíte de acesso exige `CREATEROLE`; use um banco de desenvolvimento com conta administrativa. Ela verifica CPF, FKs, histórico, laudos, saldo, entrega parcial, devolução excessiva, acolhimento sobreposto, alerta expirado, importação duplicada e leitura pública sem acesso a dados privados.

O segundo exige `CREATEDB` e permissão para instalar extensões. Cria um banco temporário com nome aleatório, aplica as migrações, testa duas conexões simultâneas e remove esse banco ao terminar. Verifica saída concorrente, CPF concorrente, reexecução idempotente e recusa de checksum divergente. Nunca escolhe o banco de destino da remoção a partir de entrada externa.

Na revisão do HACKAPEL 2026, as duas suítes passaram em um contêiner isolado da imagem `postgis/postgis:18-3.7`, inclusive a reexecução das migrações e o teste de checksum.

## Limites da camada de banco

As integrações externas, armazenamento/validação de conteúdo dos anexos, decisões de elegibilidade, aprovação de dados públicos e geração de previsões ainda dependem de serviços da aplicação. Não existe acesso configurado ao WhatsApp ou ao CadÚnico.

As validações diferidas consultam conjuntos completos em alguns domínios para priorizar integridade nesta primeira implementação; precisam de avaliação com carga real antes de uso intensivo. Fluxos concorrentes de coordenação, composição familiar e acolhimento devem usar transações `SERIALIZABLE` com retentativa no backend; estoque exige `READ COMMITTED` e usa sua própria serialização. Os testes de concorrência atuais cobrem estoque e CPF.

Política institucional de retenção, anonimização, autorização de integrações e proteção do armazenamento externo continuam necessárias antes da produção. O histórico restrito pode conter dados pessoais e deve receber as mesmas proteções dos cadastros.
