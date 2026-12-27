---
name: level-design
description: Ofício de level design de Roda das Almas - plantas, encontros, ritmo, atalhos, orientação e colocação de itens. Usar ao criar ou revisar uma sala, uma zona ou a posição de inimigos.
---
# Level design

Specs que mandam: 08 e 15. Código: `src/data/levels/*.json` (planta em ladrilhos de 4 m), `src/data/placements.ts` (itens, inimigos, armadilhas, adereços), `src/sim/level.ts` (paredes, portas, visão). Teste: `tests/unit/walk.test.ts`.

## Perguntas por sala

1. **Da porta, o que se vê primeiro?** Deve ser o caminho, o perigo ou a isca, nessa preferência. Nunca uma parede vazia.
2. **O que a sala ensina, testa ou torce?** Uma coisa só. Sala que não faz nenhuma das três sai ou vira respiro de propósito.
3. **Quantos inimigos me veem ao mesmo tempo da entrada?** Conte com cone de 110 graus, 12 m e linha livre; ao acordar, um chama os outros a menos de 6 m. O primeiro encontro de cada tipo é sozinho.
4. **Onde eu respiro?** Perigo, alívio, perigo. Três salas seguidas de luta pedem um corredor ou uma vista.
5. **Há cobertura contra quem atira**, e a cobertura leva até ele?
6. **O desvio se anuncia?** Segredo tem rachadura, luz fria ou algo fora do lugar.

## Medidas

- Da Roca ao chefe com o atalho aberto: até 60 s correndo.
- Nenhum inimigo acordado a menos de 6 m da porta de entrada; emboscada só com aviso visível.
- Faixa livre de 3 m entre portas. O maior golpe do inimigo da sala cabe nela com espaço para esquivar 4,2 m.
- Câmera: 2 m livres atrás de quem luta na posição mais provável.
- Item no chão não fica colado em baú nem escondido por adereço.

## Ao mexer

Planta nova exige atualizar a página 08 e passar em `walk.test.ts`. Posição de inimigo segue a ordem de `enemies` na planta. Adereço é sorteado com semente fixa: mudar a lista `SCATTER` de uma sala muda onde tudo cai, então fotografe de novo.
