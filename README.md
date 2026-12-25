# Roda das Almas

Soulslike 3D para navegador, em português, com história de isekai e visual de manhwa. Roda no computador (teclado e mouse ou gamepad) e no celular (toque).

Esta versão vai do prólogo ao primeiro chefe: Poço dos Descartados, Cravo e o refúgio do Patamar. São seis classes, 19 Dons e sorteio só com itens do jogo.

![Luta contra Cravo](docs/img/cravo.jpg)

## Rodar

Precisa do Node 22.

```sh
npm install
npm run dev        # http://localhost:5173, e o endereço da rede para abrir no celular
npm run build      # gera dist/
npm run build -- --mode single   # gera dist-single/index.html, um arquivo só
npm run build -- --mode app      # gera dist-app/, que vai dentro do APK
```

## Android

O APK sai pronto na página de [lançamentos](https://github.com/FelpHendeson/SoulsLike-Web/releases). O projeto fica em `android/`: uma tela só, que abre o jogo guardado no próprio APK, sem internet. Para gerar no seu computador, com o Android SDK, o JDK 17 e o Gradle 8.13:

```sh
npm run build -- --mode app
gradle -p android assembleRelease
```

A chave em `android/app/teste.keystore` é pública e só serve para testes. Uma versão de loja precisa de outra chave, fora do repositório.

## Testar

```sh
npm test           # regras, dados, combate e caminhada pelo mapa
FIGHTS=60 npm test # mais lutas simuladas contra Cravo por classe
npm run e2e        # navegador: história, morte, chefe, gamepad e toque
```

## Onde fica cada coisa

| Pasta | O que tem |
| --- | --- |
| `src/data` | Classes, técnicas, Dons, armas, inimigos, falas e mapas. Conteúdo novo entra aqui. |
| `src/sim` | Regras e simulação em passo fixo. Não conhece tela nem som. |
| `src/render` | Three.js: personagens, salas, efeitos, câmera e painéis do prólogo. |
| `src/audio` | Efeitos e música sintetizados. |
| `src/input` | Teclado, mouse, gamepad e toque viram a mesma intenção. |
| `src/ui` | Telas e HUD em Preact. |
| `src/game` | Ciclo da partida, que liga tudo. |
| `scripts` | Geração dos modelos compactados e dos ícones. |

As decisões que se afastam das specs estão em [docs/decisoes.md](docs/decisoes.md).

## Licenças de terceiros

Modelos e animações dos pacotes KayKit, de Kay Lousberg (CC0). Fontes Chakra Petch e Alegreya Sans (SIL OFL). As licenças dos modelos estão em `public/assets/licenses`.
