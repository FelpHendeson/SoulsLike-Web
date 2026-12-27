---
name: world-design
description: Ofício de design de mundo de Roda das Almas - lógica dos lugares, narrativa ambiental, continuidade entre zonas e identidade de cada sala. Usar ao criar ou revisar zonas, refúgio, itens com história e adereços.
---
# Design de mundo

Specs que mandam: 02 e 16 (história), 08 e 15 (zonas), 09 (paleta). Código: `src/data/placements.ts` (`SCATTER`, `FIXED`, `LOOT`, `POINTS`), `src/data/items.ts`, `src/render/levelview.ts` e `src/render/procedural.ts` (peças, luzes, marcos).

## A premissa em uma frase

Uma Roda distribui destinos; quem ela não reconhece é descartado como erro de cadastro. O mundo inteiro é uma repartição sagrada, e o humor vem dela levar a papelada a sério.

## Perguntas por lugar

1. **Quem usava esta sala, e para quê?** Se tirar os inimigos, a função ainda se lê pelos objetos?
2. **O que aconteceu aqui?** Uma cena parada por sala, contada por três objetos no máximo: a caneca ao lado da cadeira caída.
3. **Por que este inimigo está aqui**, fazendo isto, neste lugar?
4. **O que liga ao resto?** Cada zona mostra a próxima antes de chegar e guarda um rastro da anterior.
5. **O que muda quando eu volto?** O refúgio reage a cada chefe: gente, luz, objeto.
6. **Dá para reconhecer a sala em uma foto sem nome?** Duas salas iguais são uma sala repetida.

## Cuidados

- História no cenário não pode bloquear passagem, esconder inimigo nem imitar item que se pega.
- Nome de lugar, item e facção é um só no jogo inteiro. Confira tela, item e spec.
- O descarte trata de gente jogada fora. Graça com a burocracia, nunca com quem sofreu.
- Universo próprio: nada de nomes ou personagens das obras que inspiraram.
