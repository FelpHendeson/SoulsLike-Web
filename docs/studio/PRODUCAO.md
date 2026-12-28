# Plano de produção — vertical slice

**Objetivo**: 20–35 min de um soulslike 3D original em que combate, classes e exploração já convençam, antes de crescer para os cem andares. Não prometer campanha inteira inicialmente.

**Diretriz de 28/12/2026:** foco exclusivo em S1 até Felipe aprovar modelos, animações, classes, técnicas e mecânicas. A [especificação do laboratório](LABORATORIO.md) define o cenário e seus controles. S2 em diante fica aguardando essa validação.

## Marcos
| Marco | Dono principal | Aceite |
|---|---|---|
| S0 — Fundação | Produção, arquitetura, QA | Branch, cânone, equipe, isolamento de dados e entregas, baseline auditada. |
| S1 — Laboratório | Programador, QA, technical art | Blockout navegável, controles, hitboxes, câmera, fôlego, defesa e desempenho; ferramentas de teste separadas. |
| S2 — Convocação | Roteiro, world/level, HUD | Periferia, praça, cristal, tela de status e entrada na Torre; sorteio de teste persistido antes de animar. |
| S3 — Andar 1 | Level/world, gameplay | Abrigo, percurso interligado, dois desvios, atalho, três inimigos comuns e uma elite, ponto de descanso. |
| S4 — Clímax | Game design, gameplay, animador | Chefe de teste original com leitura, contra-ataques, recuperação e diferentes estilos viáveis. |
| S5 — Identidade | Arte, modelagem, animação, VFX, som | Substituir placeholders validados, testar legibilidade, animação e impacto. |
| S6 — Vertical slice | QA/DevOps | E2E, build web e Android, preview Vercel e APK testado em emulador e, quando possível, aparelho físico. |

## Fluxo da experiência
Praça e cristal → entrada → abrigo humano → caminho principal / desvio com recompensa → região avançada → atalho de retorno → chefe → perspectiva de avanço.

- Navegação orientada por marcos visuais; caminhos alternativos e recompensa; câmera adequada ao espaço; modularização de cenários.
- Ataques leves/pesados, stamina, esquiva com invulnerabilidade, guarda/aparo, lock-on, técnicas, postura, leitura das fases de golpe, combate com armas de alcance distinto.
- Gacha inicial no cristal resolve uma classe e uma habilidade principal, registra antes da apresentação. No escopo criativo de Felipe: exemplos de classe, chance, ranque, nova tentativa, troca e evolução ainda indefinidos.
- Três arquétipos de **laboratório** (corpo a corpo, ágil e distância) validam o motor, sem representar classes oficiais.
- Checkpoint, retry, perda e recuperação de recursos ficam configuráveis. Regra narrativa de morte e tipo de recurso final não aprovados.
- Atributos, equipamentos, técnicas e efeitos são declarativos.

## Critérios de aceite
- Cada golpe perigoso tem aviso e resposta; cada arquétipo provisório vence o chefe.
- Sorteio não muda ao recarregar; save persiste; isolamento entre legado e nova continuidade.
- Atalho permanece aberto e o percurso possui orientação suficiente sem depender de minimapa.
- Controles desktop, gamepad e toque funcionam; pausa e retorno preservam estado.
- 30 FPS estáveis como meta Android intermediário e 60 FPS como meta desktop; medir, registrar resolução e dispositivo.
- Build público não expõe API de debug. APK instalado, aberto e verificado; Vercel preview acessível.
- Um marco só fica concluído após revisão e registro de evidência. Testes automatizados não substituem a sensação do combate no aparelho.

## Fora da vertical slice
100 andares completos, guerras simuladas entre cinco impérios, expansão integral da economia de passes, catálogo definitivo de classes, multiplayer, loja ou monetização. Podem ser planejados depois; não implementar prematuramente.
