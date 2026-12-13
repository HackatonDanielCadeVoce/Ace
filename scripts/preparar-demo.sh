#!/usr/bin/env bash
# Uso local em um clone novo. Não conecta ao banco configurado no ambiente.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

for ferramenta in docker psql python3 node openssl; do
  command -v "$ferramenta" >/dev/null || { echo "Instale $ferramenta antes de continuar." >&2; exit 1; }
done
docker compose version >/dev/null
node -e "require('pg')" || { echo 'Execute npm ci na raiz.' >&2; exit 1; }
for arquivo in .env.local .local/minuano-db.env .local/senha-banca; do
  if [[ -e "$arquivo" || -L "$arquivo" ]]; then
    echo "Arquivo existente preservado: $arquivo. Veja docs/execucao.md para retomar a demonstração." >&2
    exit 1
  fi
done
if [[ -n "$(docker volume ls -q --filter label=com.docker.compose.project=minuano-demo)" ]]; then
  echo 'O volume de minuano-demo já existe. Use as instruções de retomada.' >&2
  exit 1
fi

mkdir -p .local
set -C
# Senhas hexadecimais podem ser inseridas diretamente nas URLs de conexão.
unset PGSERVICE PGSERVICEFILE PGHOSTADDR PGOPTIONS PSQL
export PGHOST=127.0.0.1 PGPORT=55432 PGDATABASE=defesa_civil PGUSER=defesa_civil
POSTGRES_PASSWORD=$(openssl rand -hex 24)
export PGPASSWORD="$POSTGRES_PASSWORD" POSTGRES_PASSWORD POSTGRES_PORT="$PGPORT"
app_pass=$(openssl rand -hex 24)
printf 'POSTGRES_PASSWORD=%s\nPOSTGRES_PORT=%s\n' "$PGPASSWORD" "$PGPORT" > .local/minuano-db.env
docker compose -p minuano-demo -f database/compose.yaml --env-file .local/minuano-db.env up -d --wait

# As migrações 010 e 012 referenciam este papel. Não reutilizar o dono na web.
printf "CREATE ROLE nexus_app LOGIN PASSWORD '%s';\n" "$app_pass" | psql -X -w -v ON_ERROR_STOP=1
python3 database/manage.py migrate
for arquivo in grants_publico_mobile grants_web_integracao grants_demo; do
  psql -X -w -v ON_ERROR_STOP=1 -f "database/$arquivo.sql"
done

openssl rand -hex 12 > .local/senha-banca
DATABASE_URL="postgresql://$PGUSER:$PGPASSWORD@$PGHOST:$PGPORT/$PGDATABASE" \
  node scripts/create-admin.mjs banca < .local/senha-banca
# As cargas de protocolos e estoque reutilizam dados dos relatos.
for arquivo in mock_alertas_pelotas mock_abrigos_pelotas mock_relatos_whatsapp \
    mock_protocolos_laudos mock_estoque_materiais mock_mapeamento_danos demo_pelotas; do
  psql -X -w -v ON_ERROR_STOP=1 -f "database/seed_$arquivo.sql"
done

cat > .env.local <<ENV
DATABASE_URL=postgresql://nexus_app:$app_pass@$PGHOST:$PGPORT/$PGDATABASE
AUTH_URL=http://127.0.0.1:3000
AUTH_SECRET=$(openssl rand -hex 32)
AUTH_LOCAL_LOGIN=true
MOBILE_APP_URL=http://127.0.0.1:5173
NEXO_ENGINE_URL=http://127.0.0.1:8000
ENV
echo 'Demonstração pronta. Usuário banca. A senha está em .local/senha-banca.'
