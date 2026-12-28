# Pipeline artístico — proposta

Direção provisória: dark fantasy 3D semi-realista estilizado, manhwa, silhuetas marcantes, visual original. Exterior degradado e empobrecido; praça monumental/sobrenatural; interior de cada andar como mundo independente. Os cinco impérios terão identidades visuais distintas, respeitando as cores dos soberanos; brasões e uniformes ainda não aprovados.

## Produção
1. Brief e referência de função/estilo → concept original.
2. Blockout/greybox → validar gameplay e colisão.
3. Modelo → UV/material → rig → animações → export GLB/glTF.
4. Otimização → integração → captura e comparação com briefing → QA visual e de performance.
5. Registrar origem/licença de cada componente de terceiros; nada copiado de jogos existentes.
Aproveitar `art/`, scripts e `public/assets` quando forem tecnicamente úteis. Não transportar identidades antigas como se fossem cânone. Identificar arte de laboratório como placeholder.

## Lista inicial
- Protagonista modular: corpo, cabeça/cabelo, mãos, torso/pernas/calçados, armas/armadura e VFX de classe.
- Periferia e praça/círculo/cristal; kit modular do andar, vegetação/marcos, abrigo.
- Três inimigos comuns, elite e chefe de teste; rig reutilizável para humanoides.
- Locomoção, idle, corrida, strafing, recuo, giro; ataques leves/pesados, guarda, aparo, esquiva, reação, stagger e morte; interação com cristal.
- Ataques com antecipação, fase ativa e recuperação sincronizadas à simulação. Pé sem patinar, silhueta e hitbox verificadas em vários ângulos.
- HUD/Janela do Sistema, menus, sorteio contextual; desktop, gamepad e toque; opções de reduzir flash e movimento.
- VFX de energia e impacto não podem ocultar o ataque do inimigo. Sons originais, avisos de combate, superfícies e ambiências por região.

## Orçamento provisório, a medir
| Métrica | Android intermediário | Desktop |
|---|---:|---:|
| FPS mínimo alvo | 30 | 60 |
| Triângulos visíveis | 250 mil | 600 mil |
| Draw calls | 150 | 300 |
| Luzes dinâmicas | 2 | 6 |
| Inimigos ativos | 6 | 8 |
Instancing, culling, LOD, setores, pooling, meshes e rigs compartilhados, texturas compactadas e resolução/sombras adaptativas. Usar o mesmo núcleo e assets no navegador e Android.
