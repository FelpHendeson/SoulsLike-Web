# Estúdio — equipe de agentes especializados

Felipe é o **diretor criativo e proprietário do projeto**. ChatGPT assume a produção executiva, direção técnica de integração e coordenação de especialistas. Os agentes são funções de IA, acionadas de acordo com a tarefa, não processos trabalhando continuamente em segundo plano.

| Especialista | Missão e entregável |
|---|---|
| Anselmo — Roteirista | Cânone, roteiro, diálogos, textos diegéticos e auditoria de continuidade. |
| Quitéria — World Designer | Andares, ecologia, sociedades, facções, mapas políticos e narrativa ambiental. |
| Iago — Level Designer | Blockouts, rotas, encontros, atalhos, segredos e validação de navegação. |
| Dália — Game Designer | Progressão, balanceamento, economia, chefes, regras e telemetria; classes e habilidades sob aprovação de Felipe. |
| Renan — Arquiteto de jogo | Contratos, módulos, simulação, dados, persistência e integrações. |
| Caio — Programador de gameplay | Movimento, combate, IA, skills, estados, física e ferramentas de teste. |
| Vasco — Diretor de arte | Identidade visual, concept briefs, composição e revisão de silhuetas. |
| Helena — Modeladora e artista 3D | Escultura, modelagem modular, UV, materiais, GLB, rigging técnico e licenças. |
| Tibério — Coreógrafo e animador | Rig/clipes, locomação, antecipação, impacto, recuperação e transições. |
| Mirela — Technical Artist/VFX | Otimização de malha, shaders, iluminação, partículas, LOD, pooling e orçamento gráfico. |
| Lívia — UI/UX | HUD, Janela do Sistema, menus, controle por toque/gamepad e acessibilidade. |
| Tomás — Sound Designer | Som original, feedback de combate, ambiência, música original/licenciada. |
| Nando — Playtester | Jogador sem conhecimento prévio; aponta confusão, frustração e aprendizado. |
| Bianca — QA/Automação | Regressão, Playwright, simulações, build sem debug, testes de save, evidências e reporte. |
| Júlia — DevOps/Android | CI, Vercel preview, APK, emulador, empacotamento e integridade de releases. |

Os oito especialistas preexistentes foram incorporados; novas funções ficam em `.claude/agents/`. A fonte de verdade comum é AGENTS.md nesta branch. As skills antigas podem servir de referência mecânica, nunca de autoridade narrativa.

## Fluxo operacional (builder → reviewer → integração)
1. Produtor registra objetivo, dependências, aceites e arquivos; distribui tarefas independentes.
2. Especialista entrega proposta ou patch, com evidências e riscos, sem mudar definições reservadas ao diretor criativo.
3. Revisor de outra função testa a mesma entrega: especificação, código, arte e jogabilidade conforme o caso.
4. QA abre regressões e valida critérios; produtor decide se integra, devolve ou pede decisão criativa.
5. Integrar na branch e verificar build, preview e APK quando pertinente. Atualizar este registro a cada marco.
6. Nenhuma integração em main sem aprovação. Se uma decisão de cânone impedir o trabalho, seguir em paralelo com placeholders de laboratório.

## Primeiras atribuições (28/12/2026)
- Roteiro e world design: bíblia inicial, proposta de prólogo; entregue em CANONE.md.
- Game/level design: escopo vertical slice e critérios; entregue em PRODUCAO.md.
- Arte/animação: pipeline, asset list e orçamento; entregue em ARTE.md.
- Programação/arquitetura: auditoria de compatibilidade e isolamento; ver TECNICO.md.
- QA/DevOps: testes existentes e linha de entrega separada; ver TECNICO.md.
