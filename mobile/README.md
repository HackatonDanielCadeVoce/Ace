# Minuano · App da população

[Início](../README.md) · [Demonstração integrada](../docs/execucao.md) · [Decisão técnica](DECISAO-STACK.md) · [Fontes](../docs/referencias.md)

O mesmo código Preact e TypeScript atende a PWA e o APK Android 1.8. Os dados públicos vêm da API Next.js. O clima é consultado na Open-Meteo e os setores de risco de Pelotas vêm do SGB. O app mostra quando o boletim está indisponível. Uma lista de locais históricos não confirma abertura nem vagas.

## Executar

Na raiz do repositório, com Node.js 22.12+ e npm:

```bash
cd mobile
npm ci
npm run dev -- --host 127.0.0.1 --strictPort
```

Abra [Início](http://127.0.0.1:5173), [Mapa](http://127.0.0.1:5173/#/mapa), [Guias](http://127.0.0.1:5173/#/guias) e [Pedidos](http://127.0.0.1:5173/#/pedidos). As rotas usam o fragmento da URL. Para acessar os dados da demonstração, inicie também o [servidor Next.js](../docs/execucao.md).

| Ambiente | Como o app encontra o servidor |
| --- | --- |
| Vite local | `/api` passa pelo [proxy](vite.config.ts) para `http://127.0.0.1:3000`. |
| PWA publicada | Sirva `dist/` em HTTPS, com proxy de `/api` para o Next.js. |
| Android | Defina `VITE_API_URL` com a URL HTTPS acessível pelo aparelho, incluindo `/api`, **antes do build**. Sem esse valor o APK mantém o pedido na fila. |
| Remessas | Usam `/api/mobile/remessas` na mesma origem, com cookies e SSE. Teste pelo Vite com o proxy local. A URL das APIs públicas sozinha não configura esse fluxo. |

## Testar sem conexão

```bash
npm run build
npm run preview -- --host 127.0.0.1 --strictPort
```

1. Abra [a prévia](http://127.0.0.1:4173) com rede. Visite o mapa e aguarde a instalação do service worker.
2. Marque *Offline* nas ferramentas do navegador e recarregue. Confira a abertura da interface, guias e informações salvas. Imagens de mapas ainda não visitadas, tradução VLibras, busca de CEP e atualizações meteorológicas podem ficar indisponíveis.
3. Preencha um pedido com os [dados fictícios do roteiro](../docs/avaliacao.md). Confira **Pedido salvo no celular** e o protocolo provisório.
4. Volte à rede com a API ativa. O app tenta reenviar o pedido e consulta a etapa do protocolo confirmado. Uma rejeição de dados exige revisão. Se faltar espaço, libere armazenamento antes de tentar novamente.

O modo de desenvolvimento permite testar a fila com a página aberta. Só o build web registra o service worker. No Android os recursos estão no pacote, e o app remove caches antigos do service worker após a atualização. Rascunhos, pedidos e até três fotos comprimidas por solicitação ficam no armazenamento local. Limpar os dados pode apagar pedidos pendentes.

## APK para Android

[Releases de teste](https://github.com/HackatonDanielCadeVoce/Minuano/releases/latest) · [Workflow](../.github/workflows/apk-android.yml) · [Versão nativa](android/app/build.gradle)

O arquivo `nexo-teste.apk` mantém o nome histórico para preservar links de download. O APK de depuração não inclui credenciais nem endereço de API municipal. Para compilar com servidor próprio, use JDK 21, Android SDK 36 e o [exemplo de variável pública](.env.example). Dentro de `mobile/`, após `npm ci`:

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

O arquivo fica em `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. O identificador `br.ace.nexo` é mantido para compatibilidade. O endereço `127.0.0.1` em um aparelho aponta para o próprio aparelho. Nunca inclua segredos ou `DATABASE_URL` em uma variável `VITE_*`.

## O que conferir no código

| Área | Implementação |
| --- | --- |
| Boletim, abrigos, mapa e laudos | [API pública](src/api.ts) · [cache e validade](src/dados.ts) · [clima](src/lib/clima.ts) |
| Fila, correção de rejeições e consulta do protocolo | [Pedidos](src/pedidos.ts) · [formulário](src/screens/Laudo.tsx) · [andamento](src/screens/MeusPedidos.tsx) |
| Acessibilidade | [Temas claro, escuro e alto contraste](src/lib/tema.ts) · [VLibras](src/lib/vlibras.ts) · [rotas e foco](src/app.tsx) |
| Serviços institucionais | [gov.br simulado e consentimento local](src/sessao.ts) · [WhatsApp sem número oficial configurado](src/config.ts) |
| Distribuição | [Registro da PWA](src/main.tsx) · [Capacitor](capacitor.config.ts) · [permissões nativas](android/app/src/main/AndroidManifest.xml) |

Os scripts em [scripts/](scripts/) auxiliam em capturas e acessibilidade e pressupõem ferramentas externas como Playwright e axe-core. Revise os seletores dos cenários antigos antes de usar seus resultados como evidência.
