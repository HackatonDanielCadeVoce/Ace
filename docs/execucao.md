# Execução local do Minuano

[Início](../README.md) · [Roteiro da banca](avaliacao.md) · [Banco manual](../database/README.md) · [App Android e PWA](../mobile/README.md)

As instruções usam Bash em Linux, macOS ou WSL, a partir da raiz de um clone novo. Reserve as portas 3000 (Next.js), 5173 (Vite), 55432 (PostgreSQL) e 8000 (FastAPI). Para a instalação, use Node.js 22.12 ou superior, npm, Docker com Compose v2, cliente `psql`, OpenSSL e Python 3.12 com `venv`. A revisão usou Node.js 24 e Python 3.12.

## Banco e painel

```bash
git clone https://github.com/HackatonDanielCadeVoce/Minuano.git
cd Minuano
npm ci
bash scripts/preparar-demo.sh
npm run dev -- --hostname 127.0.0.1
```

O [preparador](../scripts/preparar-demo.sh) inicia apenas o serviço de [banco](../database/compose.yaml) em um projeto Compose chamado `minuano-demo`. Ele cria o papel `nexus_app` antes das 15 migrações, aplica permissões, cria o administrador local e carrega os exemplos. Os [privilégios extras da demonstração](../database/grants_demo.sql) valem para dados fictícios em ambiente isolado. Não use esse perfil em produção.

1. Confirme `"status":"connected"` em [saúde do banco](http://127.0.0.1:3000/api/health/db).
2. Entre em [Login](http://127.0.0.1:3000/login) com `banca`. Leia a senha no arquivo local `.local/senha-banca`. O cadastro aberto cria um perfil de leitura.
3. Confira a [página da comunidade](http://127.0.0.1:3000/comunidade) e os [alertas públicos em JSON](http://127.0.0.1:3000/api/publico/alertas). A ausência de alertas válidos pode produzir uma lista vazia.

O script preserva arquivos existentes. Mantenha `.local/` e `.env.local` privados. O proprietário do banco só é usado na preparação. A [configuração de referência](../.env.example) é para instalação manual. O [Compose da raiz](../compose.yaml) também define web e motor, mas não prepara os papéis, migrações ou cenários de demonstração.

## Aplicativo da população

Em **outro terminal**, na raiz do mesmo clone:

```bash
npm --prefix mobile ci
npm --prefix mobile run dev -- --host 127.0.0.1 --strictPort
```

Acesse [o app](http://127.0.0.1:5173). O Vite encaminha `/api` para `127.0.0.1:3000`. Deixe `VITE_API_URL` vazio neste modo. Para testar a reabertura sem internet, use o [build PWA](../mobile/README.md#testar-sem-conexão).

## Motor de cenários

Em **um terceiro terminal**, ainda na raiz:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r scripts/requirements-pelotas.txt
python dashboard/server.py --port 8000
```

Abra a [saúde do motor](http://127.0.0.1:8000/api/health) e confira os campos `status`, `engine_version` e `sgb_sectors`. Volte a [Mapa e previsão](http://127.0.0.1:3000/mapa-previsao) e recarregue. A primeira simulação pode levar mais tempo.

O servidor Python oferece [OpenAPI](http://127.0.0.1:8000/docs) e uma [interface experimental própria](http://127.0.0.1:8000/). Esta interface usa a base SQLite local `data/nexo_municipal.db` e ainda exibe o nome de desenvolvimento NEXO. O campo `postgres_connected: false` é esperado ao executar o motor sem exportar `DATABASE_URL`. O servidor Next.js usa sua própria conexão PostgreSQL. Mantenha a API experimental restrita à máquina local.

## Parar e retomar

Encerre Vite, Next.js e Python com `Ctrl+C` em cada terminal. Para parar o banco sem remover o volume, execute:

```bash
docker compose -p minuano-demo -f database/compose.yaml --env-file .local/minuano-db.env stop
```

Para retomar, preserve as credenciais e o volume e execute:

```bash
docker compose -p minuano-demo -f database/compose.yaml --env-file .local/minuano-db.env up -d --wait
```

Reinicie os três servidores. Não repita a preparação inicial. O exemplo de alerta expira 12 horas depois da carga. Para criar outro, use **Novo alerta** apenas na demonstração isolada.

## Verificações

Pare os servidores de desenvolvimento antes de compilar. Execute na raiz:

```bash
npm run typecheck
npm run lint
npm run build
npm --prefix mobile run build
.venv/bin/python -m unittest discover -s tests -v
```

Para verificar a base de demonstração, use uma sessão separada. As variáveis abaixo ficam restritas ao subshell e não passam ao Next.js.

```bash
(
  set -e
  source .local/minuano-db.env
  export PGHOST=127.0.0.1 PGPORT="$POSTGRES_PORT" PGUSER=defesa_civil
  export PGDATABASE=defesa_civil PGPASSWORD="$POSTGRES_PASSWORD"
  python3 database/manage.py test
  python3 database/tests/concurrency.py
)
```

A suíte de [remessas](remessas.md#verificação) exige banco descartável separado. A [matriz do modelo](modelagem/validacao.md) inclui também cenários para revisão manual.

## Diagnóstico rápido

| Sintoma | O que verificar |
| --- | --- |
| Falha ao criar o banco | Confirme Docker em execução, `psql` no PATH, porta 55432 livre e ausência de outro projeto `minuano-demo`. Se a criação foi interrompida, examine a primeira falha e siga a [instalação manual](../database/README.md) para as etapas pendentes. |
| Página de login volta ao início | Use o endereço de `AUTH_URL` exatamente como definido. Confira `AUTH_SECRET`, `AUTH_LOCAL_LOGIN=true` e a senha do arquivo gerado. |
| Banco conectado, tela com erro | O teste de saúde executa `SELECT 1`. Verifique os três scripts de permissões, a conta usada e o log do servidor. |
| Sem boletim ou pedido pendente | Confirme o Next.js na porta 3000 e abra a API pelo [proxy do Vite](http://127.0.0.1:5173/api/publico/alertas). O APK sem URL não acessa essa API. |
| Apenas mapa público | Confira o processo FastAPI, a porta 8000 e `NEXO_ENGINE_URL`. Reinicie o Next.js após alterar variáveis. |
| Mapa-base, clima ou Libras indisponíveis | Verifique a rede e os serviços externos. O motor usa dados locais para simular cenários. |

## Registro da revisão de 13/12/2026

| Verificação local | Resultado observado |
| --- | --- |
| Next.js e Vite | Instalações com `npm ci`, checagem de tipos e builds concluídos. O ESLint retornou 0 erros e 21 avisos, incluindo dependências de hooks, imagens e variáveis sem uso. |
| Android | APK de depuração 1.8 compilado com JDK 21 e Android SDK 36. |
| PWA | Em Chromium, a prévia reabriu sem rede e mostrou mapa, guias e fontes locais. |
| Banco | 15 migrações e sete cargas aplicadas em base nova. Suítes SQL e de concorrência concluídas. |
| Painel e app | 13 páginas abertas com dados de teste. Pedido salvo offline, envio após reconexão e mudança para **Em análise** refletida no app. O reenvio da mesma solicitação devolveu o mesmo protocolo. |
| Logística | Testes de remessas passaram em banco descartável com conector local. |
| Python | Sete testes passaram, incluindo simulações, fluxo de atendimento e logística. |

Os testes usam dados de demonstração. Permanecem fora desta verificação a operação de serviços governamentais externos, a entrega de mensagens a pessoas e a validação de previsões em campo.
