# Escolhas técnicas do app Minuano

HACKAPEL 2026 · Equipe Pastel de Belém · [Como executar e testar](README.md)

## Decisão

O app usa **Preact, TypeScript e Vite** para compartilhar a interface entre a web instalável e o APK Android. A equipe avaliou também React Native/Expo e Flutter. Reutilizar a estrutura HTML dos protótipos e testar a fila no navegador reduziu o trabalho de implementação em duas plataformas.

| Necessidade | Implementação | Limite |
| --- | --- | --- |
| Abrir pelo navegador | PWA com rotas por fragmento e [Workbox](vite.config.ts) | A primeira instalação exige rede e contexto seguro. |
| Distribuir APK | [Capacitor 8](capacitor.config.ts), com o build web em `dist/` | A API pública precisa ser configurada durante a compilação. O pacote nativo dispensa service worker. |
| Lidar com conexão instável | [Armazenamento local](src/armazenamento.ts), [fila](src/pedidos.ts) e chave de envio persistida | Limite de armazenamento do dispositivo. Sem espaço, o app avisa e preserva o rascunho. |
| Ler informações territoriais | Leaflet sob demanda, setores SGB e listas de alternativas | Os mapas-base dependem de provedor externo ou de blocos já disponíveis em cache. |
| Apoiar leitura e navegação | Rawline e Atkinson empacotadas, ícones Lucide, temas e tradução VLibras | O serviço de Libras exige conexão. A acessibilidade precisa de testes com usuários. |

A escolha do APK mantém o mesmo código de telas, com adaptações para localização, câmera e rede. A troca do pacote Android remove o service worker antigo para evitar uma abertura com a interface da versão anterior. [Implementação da inicialização](src/main.tsx).
