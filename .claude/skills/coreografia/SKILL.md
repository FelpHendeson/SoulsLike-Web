---
name: coreografia
description: Ofício de animação e coreografia de combate de Roda das Almas - pose, peso, antecipação, corrida, esquiva e leitura dos golpes. Usar ao criar ou revisar movimento de personagem, ataque ou reação.
---
# Coreografia de combate

Specs que mandam: 03 (tempos) e 09A (estilo). Código: `src/render/character.ts`, `life.ts`, `retarget.ts`, `trail.ts`, `gameview.ts`; clipes e tempos em `src/data/weapons.ts`, `skills.ts` e `enemies.ts`. Teste: `tests/unit/clips.test.ts`.

O autor quer sensação de vida, não realismo: pose normal, sem braços erguidos à toa, pegada certa na arma, golpe com peso.

## Como olhar

Fotografe em sequência (`quadros` e `cada` em `scripts/fotos.mjs`), de lado e de costas, porque o jogador vê as costas. Julgue primeiro a silhueta, depois o corpo, por último o pano.

1. **Antecipação, golpe, acomodação.** Dá para apontar os três na sequência? Aviso de inimigo é uma pose que se lê parada.
2. **O impacto visual cai no início da fase ativa**, com um quadro de tolerância.
3. **Peso nos pés.** Pé que toca o chão não escorrega: compare o passo do clipe com a velocidade real. Correr inclina o corpo; parar gasta um passo.
4. **O golpe nasce no quadril.** Braço que gira sozinho parece boneco.
5. **Encadeamento.** O fim de um golpe é o começo do próximo. Procure estalo entre poses.
6. **Repouso.** Peso em uma perna, arma baixa, respiração. É a pose mais vista do jogo.
7. **Famílias diferentes se movem diferente.** Adaga, machado e foice não podem compartilhar corpo.

## Limite

Tempo de aviso, fase ativa e recuperação são regra de jogo. A animação se ajusta a eles; mudar o tempo é assunto do `game-designer`.
