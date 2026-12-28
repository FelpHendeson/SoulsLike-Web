> **Branch do estúdio — nova continuidade das Torres.** Comece pela [central de desenvolvimento](docs/studio/README.md). Abaixo está o README da v0.5.0 original, preservado para operar o laboratório técnico. O jogo ainda não apresenta a nova campanha.

# Roda das Almas

Soulslike 3D para navegador, em português, com história de isekai e visual de manhwa. Roda no computador (teclado e mouse ou gamepad) e no celular (toque).

Esta versão vai do prólogo à segunda chefe: Poço dos Descartados, Cravo, o refúgio do Patamar, o Ossuário dos Contados e Sóror Catraca. As classes evoluem na Roca. São seis classes, 19 Dons e sorteio só com itens do jogo.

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
| `art` | Escultura e pintura dos personagens e do cenário, em Python com Blender. |

## Agentes e skills de revisão

`.claude/agents` tem oito especialistas para o Claude Code, cada um com uma personalidade: game designer, level designer, world designer, roteirista, coreógrafo, designer de HUD, diretor de arte e jogador de primeira viagem. O ofício de cada um fica em `.claude/skills`. `/revisar-jogo` chama a equipe e junta os laudos.

`node scripts/fotos.mjs <pasta> <poco|ossuario|patamar|lista.json> [celular]` fotografa as salas. Precisa antes de `npx vite build --mode e2e --outDir dist-e2e`.

## Documentação

| Documento | O que tem |
| --- | --- |
| [docs/specs](docs/specs/README.md) | A especificação do jogo inteiro: história, combate, classes, mapas, sistemas, arte, arquitetura e plano. |
| [docs/decisoes.md](docs/decisoes.md) | Onde a implementação decidiu ou mudou algo em relação às specs. |
| [docs/arte.md](docs/arte.md) | Origem, medidas e orçamento dos modelos 3D. |

## Personagens e cenário novos

Os personagens novos, as armas deles e o cenário são gerados por código. Os arquivos prontos já estão em `public/assets`; só precisa disto quem for mudar a arte:

```sh
pip install bpy==5.3.1 numpy scipy pillow
git clone --depth 1 https://github.com/makehumancommunity/makehuman .cache/makehuman
python3 art/construir.py            # ou só um: python3 art/construir.py cravo
python3 art/cenario.py              # Poço: paredes, pisos e objetos; não precisa do MakeHuman
python3 art/patamar.py              # Patamar
npm run art                         # malha leve, compressão e public/assets
npm run art -- cenario patamar ossos # só os cenários; armas2 são as armas de osso
npm run moves                       # movimentos: refaz moves.glb a partir de src/data/moves.ts
```

Origem, medidas e orçamento estão em [docs/arte.md](docs/arte.md). O **Estúdio de arte**, na tela inicial, mostra o modelo novo e o antigo lado a lado.

## Licenças de terceiros

Modelos e animações dos pacotes KayKit, de Kay Lousberg (CC0). Movimentos dos personagens do Mesh2Motion (CC0). Malha humana de base e variações de corpo do MakeHuman (CC0). Fontes Chakra Petch e Alegreya Sans (SIL OFL). As licenças dos modelos estão em `public/assets/licenses`.
