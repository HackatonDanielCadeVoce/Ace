# Referências, créditos e licenças

[Início](../README.md) · [Documentação](README.md) · [Estudos](estudos/README.md)

## Projeto e evento

O repositório declara a [licença MIT](../LICENSE), com aviso de copyright de 2026 da Equipe Minuano. Preserve o aviso e o texto da licença ao distribuir cópias ou partes substanciais do software. Consulte o [texto de referência da Open Source Initiative](https://opensource.org/license/mit).

O [edital 001/2026 do HACKAPEL](https://hackapel.pelotas.rs.gov.br/storage/editais/edicao-2/1MfmMYvC5H1kEqLQ5xtjfLEHqOluPQoA2q2z5YiK.pdf) descreve os entregáveis e o uso de software livre nos itens 7.2–7.4. Os itens 12.6–12.9 e o Anexo I tratam da cessão de direitos patrimoniais. A equipe e a organização devem conferir a titularidade indicada na licença com o termo firmado. Consulte também o [portal do evento](https://hackapel.pelotas.rs.gov.br/).

## Dados e cartografia

| Fonte | Uso e rastreabilidade |
| --- | --- |
| Moura, E. M. e Silva, H. R. (2025). [Cartografia de risco geológico de Pelotas](https://rigeo.sgb.gov.br/handle/doc/25531), SGB-CPRM | 11 setores de inundação, seis de risco alto e cinco de risco muito alto. [Geometrias](../data/raw/pelotas/sgb_risco_2025.geojson) · [atributos](../data/processed/pelotas/setores_risco_sgb_2025.csv). |
| [Atlas Digital de Desastres no Brasil](https://atlasdigital.mdr.gov.br/paginas/downloads.xhtml) e [S2iD](https://s2id.mi.gov.br/) | Eventos e impactos declarados. Consulte o [manifesto](../data/raw/pelotas/manifest.json) e os [registros municipais](../data/processed/pelotas/eventos_pelotas.csv). |
| [IBGE, Censo 2022](https://sidra.ibge.gov.br/tabela/4714) e [municípios do RS](https://servicodados.ibge.gov.br/api/v1/localidades/estados/43/municipios) | Referências populacionais e territoriais. Pelotas tem código 4314407. |
| [Open-Meteo](https://open-meteo.com/en/docs) e [séries históricas ERA5](https://open-meteo.com/en/docs/historical-weather-api) | Condições e previsões de modelos e séries de reanálise. Ver [termos de uso](https://open-meteo.com/en/terms) e [código de consulta](../mobile/src/lib/clima.ts). |
| [HidroSens, canal 2541390](https://thingspeak.com/channels/2541390), [canal 2544062](https://thingspeak.com/channels/2544062) e [Embrapa/UFPel](https://agromet.cpact.embrapa.br/estacao/boletim.php) | [Estudo ambiental e comparação das séries](estudos/NEXO_chuva_inundacao_seca_impactos.md). |
| [Terrain Tiles no AWS Open Data](https://registry.opendata.aws/terrain-tiles/) | [Aquisição da grade altimétrica](../scripts/fetch_pelotas_dem.py) para simulação. |
| © [Colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright) | Cartografia das capturas e [extração da malha viária](../scripts/fetch_pelotas_roads.py). Dados sob ODbL. Ver [política de uso dos mapas](https://operations.osmfoundation.org/policies/tiles/). |

Outras bases de visualização incluem [OpenTopoMap](https://opentopomap.org/about) e [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9). São serviços externos opcionais. Verifique as atribuições do provedor e os termos de publicação de cada camada.

## Interface, localização e acessibilidade

- [BrasilAPI](https://brasilapi.com.br/), [ViaCEP](https://viacep.com.br/) e [Nominatim](https://nominatim.org/release-docs/latest/) dão suporte à [busca de endereço](../mobile/src/lib/cep.ts).
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [VLibras](https://vlibras.gov.br/doc/widget/installation/webpageintegration.html) e [tipografia do padrão digital de governo](https://www.gov.br/ds/fundamentos-visuais/tipografia) orientam a interface. Consulte o [guia de design](../design.md) e a [bibliografia de comunicação](comunicacao-calma.md).
- Os [guias ilustrados](../mobile/src/components/TirinhasDefesaCivil.tsx) indicam como referências a [Defesa Civil Nacional](https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil/vendaval.pdf) e o National Weather Service para [inundações](https://www.weather.gov/afc/FloodSafety) e [raios](https://www.weather.gov/safety/lightning-tips).
- As [capturas do README](imagens/) mostram o Minuano 1.8 no emulador Android e o painel Next.js com dados de teste. Os [desenhos iniciais](../design/telas/) registram o processo de design.

## Fotos e outros materiais de terceiros

O [componente de abrigos](../mobile/src/components/AbrigoInfo.tsx) identifica as fotos de arquivo da Prefeitura de Pelotas, de 2024. Esses registros históricos não informam ocupação atual.

| Local | Crédito e publicação original |
| --- | --- |
| Escola Edmar Fetter | [Divulgação/SAS](https://www.pelotas.com.br/noticia/prefeitura-desocupa-abrigo-da-escola-edmar-fetter) |
| Antiga AABB | [Michel Corvello](https://www.pelotas.com.br/noticia/abrigo-recebe-apresentacao-da-banda-do-exercito) |
| ESEF/UFPel | [Gustavo Vara](https://www.pelotas.com.br/noticia/abrigo-de-pelotas-e-referencia-em-acolhimento-e-integracao) |
| Colônia Z3 | [Michel Corvello](https://www.pelotas.com.br/noticia/colonia-z3-e-exemplo-de-acolhimento-em-abrigo-do-municipio) |

As imagens de [relatos fictícios](../public/mock-relatos/), [ilustrações](../mobile/public/guias/), fotografias, marcas e bases externas precisam de verificação de procedência e autorização para novos usos. A disponibilidade pública e o crédito não estabelecem licença de redistribuição. A MIT do projeto não substitui os termos de terceiros.

## Bibliotecas e fontes

As versões das bibliotecas estão nos arquivos de dependências do [painel](../package-lock.json), do [app](../mobile/package-lock.json) e do [motor](../scripts/requirements-pelotas.txt). Cada pacote preserva sua licença. Os avisos locais incluem [Rawline](../public/identity/OFL.txt) e [Atkinson Hyperlegible Next](../mobile/public/identity/Atkinson-OFL.txt) sob SIL OFL 1.1, [Leaflet](../public/identity/Leaflet-LICENSE.txt) sob BSD-2-Clause e [Lucide](../mobile/public/identity/Lucide-LICENSE.txt) com os créditos ISC e MIT. Consulte a [identidade visual](../public/identity/README.md).
