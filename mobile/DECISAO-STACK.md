# Decisão de stack · app da população

> 12/12/2026 · Hackapel 2026 · equipe Ace

## Requisitos que pesam

Celular Android simples e rede fraca; funcionar sem internet (último alerta, abrigos, contatos, fila de pedidos); instalar sem loja; demonstrar por QR code; entregar em poucas horas; mapa com camadas e lista equivalente; WCAG 2.2 AA.

## Opções comparadas

| Critério | **Vite + Preact + TS (PWA)** | React Native / Expo | Flutter |
|---|---|---|---|
| Tamanho | ~28 kB gzip de JS inicial (medido no build); Leaflet (~45 kB) só carrega na tela do mapa | APK de 20–40 MB | APK de 15–25 MB (web: ~2 MB de runtime) |
| Instalação | Abre pelo QR code e "Adicionar à tela inicial"; nenhuma loja | Precisa de APK/Play Store ou Expo Go | Precisa de APK/Play Store |
| Offline | Service worker (Workbox) guarda o app e os dados; IndexedDB/localStorage para a fila | Bom, com libs extras | Bom, com libs extras |
| Tempo de desenvolvimento | Baixo: as telas de referência já são HTML/CSS; copiamos estilos e rótulos | Médio: reescrever estilos em StyleSheet, build nativo | Médio/alto: reescrever tudo em widgets, Dart |
| Acessibilidade | HTML semântico nativo (`label`, `fieldset`, `aria-live`), TalkBack funciona direto | Boa, mas com props próprias (`accessibilityLabel`) | Boa no nativo; no web o leitor de tela é fraco |
| Mapa | Leaflet + OSM, maduro e leve | react-native-maps (Google) ou WebView | flutter_map |

## Decisão

**PWA com Vite + Preact + TypeScript**, `vite-plugin-pwa` (Workbox) para o service worker, Leaflet + OpenStreetMap carregado sob demanda, `lucide-preact` para ícones e `@fontsource/atkinson-hyperlegible-next` com a fonte empacotada.

Por quê:

- **É a única opção que se instala pelo QR code sem loja** e que roda em qualquer navegador moderno do Android.
- **Menor download**: o app inteiro cabe em poucos kB, o que importa em rede 3G fraca e em pacote de dados pré-pago.
- **Mais rápido de entregar**: as telas do canvas já são HTML com estilos inline; a tradução é quase direta.
- **Preact em vez de React**: mesma API, 4 kB em vez de ~45 kB.

Limitações aceitas:

- Push e SMS continuam nos canais oficiais (40199, WhatsApp). Notificação push em PWA no Android funciona, mas fica para depois.
- No iPhone, o PWA precisa ser adicionado à tela inicial pelo Safari.
- Se um dia for necessário acesso a recursos nativos (cell broadcast, contatos), o mesmo código pode ser empacotado com Capacitor, sem reescrever as telas.
