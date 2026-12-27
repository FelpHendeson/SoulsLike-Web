---
name: hud
description: Ofício de HUD e interface de Roda das Almas - leitura em combate, botões de toque, menus, gamepad e acessibilidade. Usar ao criar ou revisar telas, barras, botões e avisos.
---
# HUD e interface

Spec que manda: 09. Código: `src/ui/` (`hud.tsx`, `touch.tsx`, `menus.tsx`, `style.css`), `src/input/input.ts`.

Referências do gênero no celular: ação à direita em arco em volta do ataque, movimento à esquerda, centro sempre livre, vida e recurso juntos, botão que mostra recarga em si mesmo. Aproveite a organização, não a aparência nem a arte de outro jogo.

## Perguntas

1. **Em 300 ms, sem tirar o olho do inimigo**, sei minha vida, meu Fôlego e se a técnica está pronta?
2. **O polegar alcança?** Alvo de 48 px ou mais, 8 px entre alvos, ataque e esquiva no arco natural. Teste em 844 × 390 e em 667 × 375, com área segura.
3. **O que está na tela e não muda minha próxima decisão?** Esconda fora de combate.
4. **Dois avisos ao mesmo tempo se cobrem?** Dica, legenda, faixa, item recebido e barra do chefe precisam de lugares próprios.
5. **Uma família visual.** Mesma moldura, mesmos cantos, mesmos pesos, mesma escala de texto.
6. **Funciona só com gamepad e só com toque?** Foco visível, voltar sempre no mesmo botão.
7. **Contraste** de 4,5 no texto, e informação que não dependa só de cor.

Fotografe com cena clara e escura atrás. HUD bonito em fundo preto não prova nada.
