# SoulsLike-Web — estúdio da nova continuidade das Torres

## Fonte de verdade
- A direção criativa é de Felipe Hendeson. A sua premissa de 28/12/2026 consta em [docs/studio/CANONE.md](docs/studio/CANONE.md) e prevalece nesta branch.
- As specs em `docs/specs/` e os conteúdos de Roda das Almas são legado técnico, NÃO cânone novo. Não transportar Orvane, Ilyra, Roda, Descartados, nomes de personagens, classes, Dons ou finais automaticamente.
- O título público ainda não foi decidido. "Ascensão das Torres" designa a branch/linha de trabalho, não o nome definitivo do jogo.
- A equipe pode propor e prototipar, mas classes, habilidades, técnicas, raças, regras narrativas e acontecimentos centrais são decisões de Felipe. Registre propostas como propostas.
- Consulte [equipe](docs/studio/EQUIPE.md), [plano de produção](docs/studio/PRODUCAO.md), [arte](docs/studio/ARTE.md) e [plano técnico](docs/studio/TECNICO.md) antes de alterar o projeto.

## Trabalho
- Branch de integração: `studio/ascensao-das-torres`. Não fazer merge em main sem autorização.
- Planejar a tarefa, atribuir dono de implementação e revisor independente; delimitar arquivos. Revisores não editam os mesmos arquivos simultaneamente.
- Motor TS/Three/Preact/Rapier e Android WebView existentes são a linha de partida. Não trocar engine nem duplicar o código por plataforma sem uma decisão documentada.
- Em cada etapa: evidência de teste, captura jogável quando visual, relatório de problemas e riscos; atualizar o backlog e o documento dono da regra.
- Usar dados parametrizados para conteúdo, simulação determinística em passo fixo e uma interface de intenção para teclado, gamepad e toque.
- Nenhum asset externo sem licença verificada. Não reproduzir jogos existentes. Assets e áudio originais ou devidamente licenciados, com rastreabilidade.
- As ferramentas de depuração devem existir apenas em desenvolvimento/teste; nunca em build público.
- Não apagar saves existentes; usar namespace separado e migrações testadas.
- Não prometer APK, FPS ou release antes de verificar com evidências. Publicar previews na Vercel e APKs de teste; produção só depois de aprovação.
