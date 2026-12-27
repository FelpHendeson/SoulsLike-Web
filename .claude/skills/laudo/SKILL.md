---
name: laudo
description: Como olhar o jogo por dentro e escrever o laudo de uma revisão. Usar em toda revisão feita por um especialista de Roda das Almas.
---
# Laudo de revisão

## Antes de opinar

1. Leia `docs/specs/README.md` (diz qual página manda em cada assunto) e só as páginas do seu ofício.
2. Leia `docs/decisoes.md`. O que está lá foi decidido de propósito: pode discordar, mas diga que sabe que é decisão.
3. Veja o jogo, não só o código. O que o jogador percebe é o que conta.

## Como ver

- Fotos por sala: `npx vite build --mode e2e --outDir dist-e2e` e depois `node scripts/fotos.mjs <pasta> <poco|ossuario|patamar>`. Para cenas escolhidas, celular ou uma sequência de golpe, passe uma lista em JSON; o formato está no alto do arquivo.
- Números e lutas: a simulação roda sem tela. `tests/unit/helpers.ts` tem `saveWith`, `run`, `teleport` e o `Bot`, um jogador mediano. Script de medição é descartável, fora do repositório.
- Sem placa de vídeo cada foto leva vários segundos. Peça poucas e boas.

## O que vale como achado

Um achado tem lugar, prova e consequência para quem joga. Prova é uma medida, uma foto, uma linha de código ou uma conta. "Poderia ser melhor" não é achado. Se a suspeita não se confirmou, não relate.

Marque o que foi **visto**, o que foi **medido** e o que é **palpite**. Sensação de luta com gente de verdade é sempre palpite: um robô não sente.

## Formato

No máximo 12 achados, do mais grave ao menos grave. Cada um:

```
### [grave|médio|leve] Título que diz o problema
- Onde: sala ou tela, e arquivo:linha
- Prova: o que vi ou medi
- Para quem joga: o que acontece
- Conserto: a menor mudança que resolve, com os valores exatos
- Dono: qual ofício conserta
```

- **grave**: trava, engana, ou faz alguém largar o jogo nos primeiros 30 minutos.
- **médio**: atrapalha toda partida, mas dá para seguir.
- **leve**: acabamento.

Termine com **três coisas que funcionam e não devem ser mexidas**, e com o que não deu para verificar.
