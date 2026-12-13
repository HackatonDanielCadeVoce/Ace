<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/identity/minuano-logo-light.svg">
    <img src="public/identity/minuano-logo.svg" width="305" alt="Minuano">
  </picture>
</p>

# Minuano · Resiliência climática em Pelotas

**[HACKAPEL 2026](https://hackapel.pelotas.rs.gov.br/) · Equipe Pastel de Belém · Pelotas, RS**

Quando uma rua alaga, o morador precisa saber onde buscar ajuda. A equipe municipal precisa decidir quais áreas atender e acompanhar cada pedido. O Minuano reúne essas duas perspectivas em um aplicativo para a população e um painel para a Defesa Civil.

**[Executar a demonstração](docs/execucao.md) · [Roteiro da banca](docs/avaliacao.md) · [APK Android](https://github.com/HackatonDanielCadeVoce/Minuano/releases/latest) · [Documentação](docs/README.md)**

> **Protótipo de demonstração.** Os alertas, as vagas e os atendimentos das telas são exemplos. As simulações são experimentais. Use apenas dados fictícios e siga os canais oficiais em emergências.

## Da previsão ao atendimento

![Painel do Minuano com ocorrências, famílias, alerta de ventos, entregas em andamento e protocolos individuais](docs/imagens/painel.png)

| Etapa | Para quem mora em Pelotas | Para quem coordena a resposta |
| --- | --- | --- |
| Antes | Consultar a previsão, os setores de risco e os guias. | Simular chuva, vento e elevação da água e identificar possíveis isolamentos. |
| Durante | Ler um alerta, localizar abrigos e consultar a última atualização disponível. | Publicar avisos, consultar relatos e acompanhar ocupação e vagas. |
| Depois | Pedir laudo de moradia, inclusive sem conexão, e acompanhar o protocolo. | Coordenar vistorias, registrar danos e acompanhar a retirada e a entrega de materiais. |

### Um pedido mesmo sem sinal

| Alerta e previsão | Setores de risco | Pedido salvo sem rede | Protocolo em análise |
| :---: | :---: | :---: | :---: |
| <img src="docs/imagens/alerta.png" width="190" alt="Início do aplicativo com aviso de ventos e dados da Open-Meteo"> | <img src="docs/imagens/risco.png" width="190" alt="Mapa de Pelotas com os setores do SGB e áreas publicadas"> | <img src="docs/imagens/fila.png" width="190" alt="Comprovante provisório salvo somente no aparelho"> | <img src="docs/imagens/andamento.png" width="190" alt="Linha do tempo de um laudo após o recebimento pela equipe"> |

O número provisório fica no aparelho. Quando a API confirma o recebimento, o app passa a mostrar o protocolo do servidor. Se a conexão cair durante o envio, a mesma chave permite repetir a tentativa sem abrir dois protocolos. O operador atualiza a etapa no painel e o morador consulta **Meus pedidos**.

### Onde entra a inteligência artificial

O motor combina a cartografia do [Serviço Geológico do Brasil](https://rigeo.sgb.gov.br/handle/doc/25531), terreno e condições ambientais. A simulação estima a exposição e mostra trechos viários que podem ficar bloqueados. Modelos de aprendizado de máquina estimam separadamente desalojados e desabrigados. A equipe avalia os resultados antes de tomar decisões.

![Simulação de inundação no mapa de Pelotas com exposição estimada, vias e comunidades potencialmente isoladas](docs/imagens/simulacao.png)

O teste local dos modelos de impacto tem apenas **quatro eventos de Pelotas**. Os números da imagem pertencem a um cenário simulado. Veja os [métodos e limites](docs/avaliacao.md#como-interpretar-os-resultados) e os [resultados dos experimentos](reports/pelotas/).

## Como testar

**Para explorar o app**, use Node.js 22.12+ e npm na raiz do clone.

```bash
npm --prefix mobile ci
npm --prefix mobile run dev -- --host 127.0.0.1
```

Abra [o app local](http://127.0.0.1:5173). Sem servidor, use o mapa, os guias e o rascunho. O [APK de teste](https://github.com/HackatonDanielCadeVoce/Minuano/releases/latest) também sai sem endereço de API configurado. Para receber alertas de exemplo, enviar pedidos e ver o painel, use a demonstração integrada.

**Para avaliar o fluxo completo**, use um clone novo com Bash, Node.js, Python 3.12, Docker Compose, `psql` e OpenSSL.

```bash
git clone https://github.com/HackatonDanielCadeVoce/Minuano.git
cd Minuano
npm ci
bash scripts/preparar-demo.sh
npm run dev -- --hostname 127.0.0.1
```

Entre no [painel](http://127.0.0.1:3000/login) com o usuário `banca` e a senha gerada em `.local/senha-banca`. Abra o app em outro terminal com os comandos acima. Para habilitar os cenários, siga a [etapa do motor em Python](docs/execucao.md#motor-de-cenários). A [página comunitária](http://127.0.0.1:3000/comunidade) dispensa login.

## Guia do repositório

| Quero consultar | Onde encontrar |
| --- | --- |
| Objetivos, requisitos, uso de IA e roteiro de verificação | [Guia de avaliação](docs/avaliacao.md) |
| Instalação, credenciais locais, testes e solução de problemas | [Execução](docs/execucao.md) · [Banco](database/README.md) · [PWA e Android](mobile/README.md) |
| Arquitetura e evidências | [Estudos](docs/estudos/README.md) · [Modelo de dados](docs/modelagem/modelo.md) · [Testes](tests/test_nexo_platform.py) |
| Experiência de uso | [Design](design.md) · [Protótipos iniciais](design/telas/README.md) · [Comunicação de risco](docs/comunicacao-calma.md) |
| Dados, bibliografia e direitos de uso | [Referências e atribuições](docs/referencias.md) · [Licença MIT](LICENSE) |

Os serviços de WhatsApp, gov.br e CadÚnico exigem integrações institucionais. A demonstração não envia alertas à população nem consulta cadastros governamentais.
