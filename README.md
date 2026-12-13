# NEXUS · Defesa Civil de Pelotas

Sistema web da Defesa Civil de Pelotas, com uma área pública para a comunidade. O frontend inicial usa Next.js, oferece um PWA instalável e conecta ao PostgreSQL existente exclusivamente pelo servidor Next.js.

## Executar o frontend

Requisitos: Node.js 18.18+ e acesso a uma instância PostgreSQL já configurada.

```sh
npm install
cp .env.example .env.local
```

Edite `.env.local` com os dados de conexão do PostgreSQL existente e inicie o Next.js:

```sh
npm run dev
```

A aplicação fica em `http://localhost:3000`. O endpoint `GET /api/health/db` executa `SELECT 1` usando a conexão do servidor; sem `DATABASE_URL` responde com status `503`. O navegador nunca recebe credenciais nem se conecta diretamente ao banco.

O PWA publica o manifesto em `/manifest.webmanifest`, registra `public/sw.js` e mantém a página inicial em cache para oferecer um shell básico offline. Os recursos estáticos do Next.js são revalidados pela rede e só usam o cache como fallback offline. Alertas, mapas, protocolos, autenticação e fluxos operacionais ainda precisam de suas APIs e telas.

O VLibras Widget é carregado globalmente após a página ficar interativa, em todas as rotas. A tradução em Libras depende de conexão com a internet para carregar o serviço oficial.

O painel inicial (`/`) segue o mockup W01 e usa valores explicitamente fictícios em `src/data/dashboard-demo.ts`; não são dados lidos do PostgreSQL. A tela de mapa e previsão W02 está disponível em `/mapa-previsao` e usa dados ilustrativos em `src/data/map-demo.ts`, sem conexão com dados operacionais. A página comunitária inicial segue disponível em `/comunidade`. As ações ainda não implementadas aparecem desabilitadas.

A criação de alertas W03 está disponível em `/alertas/novo`. O formulário e as prévias são demonstrativos: não salvam rascunhos, não consultam alcance geográfico e não enviam nem publicam alertas. O SMS é gerado localmente e sinaliza mensagens acima de 160 caracteres.

A tela de relatos do WhatsApp W04 está disponível em `/relatos-whatsapp`. Filtros, seleção de relato e exportação CSV funcionam sobre exemplos fictícios locais; WhatsApp, CadÚnico, dados completos, entregas e protocolos ainda não estão integrados.

A tela de entregas de recursos W05 está disponível em `/entregas-recursos`. A aba Entregas lista os registros do banco e oferece **Nova entrega**. As abas de equipes, órgãos e fornecedores continuam demonstrativas.

O controle em `/estoque` usa o PostgreSQL configurado em `DATABASE_URL`, com as migrações de `database/` aplicadas. Nessa página são cadastrados materiais e registradas entradas. As entregas são registradas exclusivamente em **Entregas de recursos → Nova entrega**, um material por registro. O depósito, o responsável, o protocolo, a família vinculada, o recebedor e o comprovante disponível devem existir no banco. Entrega e saída são gravadas na mesma transação, com atualização automática do saldo; não há uma segunda operação manual de baixa. O estoque recarrega ao abrir a página ou retornar o foco à janela. Os endpoints `/api/estoque` e `/api/entregas` aceitam apenas suas respectivas operações.

Como o sistema ainda não possui autenticação administrativa, a API de estoque só é habilitada em desenvolvimento local; antes de disponibilizá-la em produção, integre identidade, permissões por órgão e acesso aos dados pessoais. Não há criação automática de usuários, depósitos, comprovantes ou dados de exemplo. A conexão deve usar uma conta de banco apropriada para essas operações e a auditoria; dados e arquivos sensíveis exigem controle de acesso.

A tela de mapeamento de danos W06 está disponível em `/mapeamento-danos`. Ela reutiliza o mapa ilustrativo de W02 e mostra indicadores e áreas afetadas demonstrativos; salvar o evento no histórico depende de integração.

A tela de protocolos e laudos W07 está disponível em `/protocolos-laudos`. Filtros e ordenação funcionam sobre exemplos fictícios; os totais são demonstrativos e criar protocolos depende da integração com a API.

A tela de detalhes de protocolo W08 está disponível em `/protocolos-laudos/PRT-2026-0412`. Os dados pessoais e o andamento são fictícios; registrar vistoria, emitir laudo e encaminhar protocolos ainda dependem de integração.

Os elementos compartilhados do painel — cartões, cabeçalhos, botões, status, barras de progresso e campos — ficam em `src/components/dashboard/ui.tsx`; tabelas e filtros reutilizáveis ficam em `src/components/dashboard/`.

## Banco de dados

O PostgreSQL/PostGIS existente e sua documentação estão em [`database/README.md`](database/README.md). Este frontend não cria bancos, não executa migrações e não altera schemas ou dados. Configure uma conta de aplicação com os privilégios mínimos necessários; o endpoint de verificação precisa apenas abrir uma conexão e executar `SELECT 1`.

## Documentação do projeto

1. [Modelo e diagramas ER](docs/modelagem/modelo.md)
2. [Dicionário de dados](docs/modelagem/dicionario.md)
3. [Regras de integridade e acesso](docs/modelagem/regras.md)
4. [Cenários de validação](docs/modelagem/validacao.md)
5. [Design e acessibilidade](design.md)
