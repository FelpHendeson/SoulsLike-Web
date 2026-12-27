---
name: game-design
description: Ofício de game design de Roda das Almas - curva de nível, economia, recompensa, equilíbrio de classes, inimigos e chefes. Usar ao criar ou revisar números, itens, classes, Dons ou progressão.
---
# Game design

Specs que mandam: 03 (dano e tempos), 04 e 13 (classes), 05 e 17 (Dons), 06 (itens e nível), 07 e 15 (inimigos). Código: `src/data/`, `src/sim/rules.ts`, `src/sim/forge.ts`, `src/sim/evolve.ts`.

## O que medir

- **Fios por zona contra custo do nível.** Some `threads` dos inimigos de uma passada e compare com `levelCost`. Diga em que nível cada pessoa chega ao chefe limpando tudo, e pulando metade.
- **Golpes para matar e para morrer.** Referência: comum cai em 2 a 5 golpes leves; o jogador aguenta 4 a 6 golpes comuns e 2 a 4 pesados de chefe. Meça por classe, com o equipamento que se tem naquela sala.
- **Tempo de chefe.** De 90 s a 3 min para quem vence. Menos é anticlímax; mais é paciência, não perícia.
- **Distância entre classes.** Diferença de vitória entre a melhor e a pior é aviso, não sentença: o robô joga mal com Mago e Ceifador. Separe culpa do robô e culpa do número.
- **Recompensa.** Todo desvio paga com algo que muda o jogo de alguém. Item que só serve a uma classe precisa de um plano para as outras cinco.
- **Escolha falsa.** Se uma opção é sempre melhor, não há escolha. Procure armadura, carretel e Dom que ninguém trocaria.

## Regras de mão

- Mexa em um número por vez e refaça a medida que provou o problema.
- Dificuldade vem de leitura e posição, nunca de vida inflada.
- Morrer custa tempo, não vontade: o que se perde precisa dar para buscar.
- Bloqueio de progresso (chave, nível, Fuso) avisa o que falta e onde procurar.
- Não ajuste o combate só pela luta simulada sem dizer isso em `docs/decisoes.md`.
