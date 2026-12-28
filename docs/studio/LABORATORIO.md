# S1 — Laboratório de combate
**Decisão de Felipe em 28/12/2026:** construir antes da campanha uma sala quadrada de masmorra para refinar modelos, animações, classes, técnicas e mecânicas. Não iniciar o restante da história até aprovar a qualidade da base jogável.

## Arena
- Um quadrado de 32 × 32 m, piso e paredes de pedra, tochas distribuídas pelas quatro paredes, iluminação neutra suficiente para inspeção.
- Sem portas, escadas, pilares no centro, loot, NPCs, interações narrativas ou eventos de progressão.
- Motor e modelos da versão anterior reaproveitados exclusivamente como material de teste; não são o catálogo definitivo da Torre.

## Uso
- No título, **Laboratório de combate**. Em jogo, pausa → **Configurar laboratório**.
- Seleção de classe, estágio (1 / 2 / 3), caminho, arma, Dom, inimigo, quantidade (0–6, chefe até 1) e semente.
- Padrão: espadachim com arma inicial, um boneco permanente e recursos normais.
- Recursos ilimitados repõem fôlego, aura/mana, cantil e consumíveis; não removem dano, tempo de animação, cooldowns ou derrota.
- **Repor vida e recursos** cura e reabastece sem recriar o encontro. **Reiniciar atual** preserva o equipamento e as técnicas escolhidas no menu Personagem, zerando o encontro e as métricas. **Aplicar e reiniciar** instala uma nova configuração, recria o equipamento inicial daquela configuração. A derrota recria o encontro mantendo o loadout de sessão e as métricas acumuladas.
- HUD: alvos vivos (incluindo invocações), acertos, dano causado e último golpe. A semente repete a aleatoriedade da simulação, não a sequência de entrada do usuário.
- Sem autosave ou alteração de slots, sem sorteio e sem recompensas de campanha. A campanha anterior fica acessível apenas como compatibilidade.

## Validação e próximos refinamentos
Testes unitários e navegadores em CI, screenshot como artefato; APK de teste no emulador. Medir e iterar animações, transições, hitboxes, câmera, desempenho, classes e técnicas. Antes da passagem para S2, validar a sensação de combate com Felipe (inclusive no Android real).
