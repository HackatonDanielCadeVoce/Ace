# Documentação do Minuano

[Visão geral](../README.md) · [Roteiro da banca](avaliacao.md) · [Instalação e testes](execucao.md) · [Referências e atribuições](referencias.md)

## Arquitetura da demonstração

```mermaid
flowchart LR
    A["App da população<br/>PWA ou Android"] -->|"API pública"| N["Next.js<br/>painel e APIs"]
    C["Portal da comunidade"] --> N
    O["Operador autenticado"] --> N
    N -->|"nexus_app"| P[("PostgreSQL + PostGIS")]
    N -->|"NEXO_ENGINE_URL"| F["FastAPI<br/>cenários e logística"]
    F --> D["Dados territoriais e modelos"]
    F --> S[("SQLite experimental")]
    A -->|"clima e cartografia"| E["Serviços externos"]
    N -->|"anexos em desenvolvimento"| U["Diretório privado"]
```

O [app](../mobile/README.md) envia o pedido à [API pública](../src/app/api/publico/laudos/route.ts). O servidor registra ocorrência, imóvel, solicitação e protocolo em uma transação. O [painel](../src/app/protocolos-laudos/) usa a sessão do operador e controla o acesso por permissão e órgão. O app recupera apenas a etapa e a referência do pedido. A consulta pública por número requer revisão de proteção contra consultas indevidas antes de qualquer uso com dados pessoais.

A [integração com o motor](../src/lib/engine-client.ts) fornece cenários ao mapa e propostas logísticas. O [servidor Python](../backend/api.py) também serve um protótipo anterior em [dashboard/](../dashboard/), separado do painel principal e do [aplicativo atual](../mobile/). NEXO e NEXUS eram nomes de desenvolvimento e ainda aparecem em identificadores, modelos, migrações e artefatos anteriores.

## Por área

| Área | Documentos |
| --- | --- |
| Avaliação | [Problema, requisitos e demonstração](avaliacao.md) · [Execução e testes](execucao.md) |
| Atendimento | [Cobertura dos cadastros](cobertura-cadastros.md) · [Remessas por código](remessas.md) |
| App | [PWA e Android](../mobile/README.md) · [Escolhas técnicas](../mobile/DECISAO-STACK.md) |
| Dados | [Instalação do banco](../database/README.md) · [Modelo e diagramas](modelagem/modelo.md) · [Dicionário](modelagem/dicionario.md) · [Regras](modelagem/regras.md) · [Validação](modelagem/validacao.md) |
| Inteligência territorial | [Estudos, modelos e resultados](estudos/README.md) · [Fontes e licenças](referencias.md) |
| Design | [Guia visual](../design.md) · [Telas implementadas](HANDOFF.md) · [Desenhos iniciais](../design/telas/README.md) · [Comunicação](comunicacao-calma.md) |
| Histórico | [Registro de decisões](DECISOES.md) · [Plano de telas](plano-de-telas.md) · [Plano inicial de integração](plano-integracao.md) |

## Limites de uso

- O login do painel usa Auth.js e senhas locais. As telas de gov.br e CadÚnico do app demonstram um fluxo sem consulta oficial. Mensagens externas dependem de configuração e autorização.
- O [armazenamento de anexos do painel](../src/lib/private-file-storage.ts) usa arquivos privados fora de `public/`, por padrão em `.nexus-private-files/`. Aceita PDF, JPEG e PNG até 10 MiB. A revisão de quarentena exige operador autorizado. Não há antivírus integrado ou exclusão automática. O provedor local é bloqueado em produção.
- Antes de um piloto com dados reais, revise identidade, permissões por serviço, política de retenção, armazenamento no aparelho, proteção dos anexos e governança dos dados. A existência de testes técnicos não certifica o uso em emergências.
