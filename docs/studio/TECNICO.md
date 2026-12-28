# Arquitetura, ferramentas e entrega

## Auditoria da base original
Base = main, commit 705834a61d22da4352d3be68a86826e1debe5209, versão 0.5.0 de Roda das Almas.
- TypeScript + Vite + Preact + Three.js + Rapier 3D; `src/sim` simula, `src/render` apresenta, `src/input` unifica controle, `src/data` parametriza, `src/ui` apresenta HUD/menus. Manter esta arquitetura.
- `src/sim/save.ts` usa schema Zod; `src/platform/saves.ts` usa IndexedDB e backups. Isolar namespace de armazenamento antes de trocar o conteúdo; não presumir compatibilidade de saves.
- `src/debug/api.ts` oferece quick, evolve, teleport, step, draw, perf; habilitada em Vite development/e2e, não production/app.
- `scripts/fotos.mjs` gera capturas reproduzíveis; `art/` e scripts de GLB/moves dão um pipeline existente; estúdio de arte acessível na UI.
- Vitest testa dados, regras, combate, caminhada, modelos e clipes. Playwright testa ciclo de jogo e entradas incluindo toque/gamepad, além de verificar API de debug ausente em build público.
- Android tem uma Activity nativa com WebView offline que empacota `dist-app`; não precisamos acrescentar Capacitor. O APK de teste tem chave pública de teste e não deve ser distribuído como release de loja.
- Vercel: projeto existente roda-das-almas, com Vite. Publicar preview na branch, sem mudar configuração/domínio de produção.
- O código do prólogo, diálogos, mapas, classes e regras de gacha ainda representa a campanha anterior. Nesta fundação a campanha permanece disponível apenas como laboratório técnico, enquanto o cânone novo é registrado e integrado gradualmente.

## Isolamento
O branch de integração usa armazenamento browser separado e ID Android separado, permitindo manter o APK anterior. O nome de teste identifica o laboratório. Para futuros saves narrativos, acrescentar marcador de continuidade/schema e testar export/import/migração antes de remover qualquer dado.

## Ferramentas de desenvolvimento
| Necessidade | Já existe | Próximo incremento |
|---|---|---|
| Selecionar arquétipo | quick(classId, gift) | Carregar catálogos temporários independentes |
| Navegar e registrar | teleport, fotos, draw | Ir a setores e objetivos da Torre |
| Combate determinístico | step e testes Vitest | Reinício de encontro, hitbox/hurtbox e visualização AI |
| Desempenho | perf | FPS/frame-time p50/p95, registro por dispositivo |
| Save | export/import pela UI | Casos de migração, semente e continuidade |
| Build publicado | Vite modes | Verificar que API __game não aparece e roda sem debug |
| Android | Gradle 8.13, JDK 17, SDK, script de emulador | Smoke e regressão em mobile real |

## Comandos
```sh
npm ci
npm run typecheck
npm test
npm run build
npm run e2e
npm run build -- --mode app
gradle -p android assembleRelease --no-daemon
```
Para teste de APK com emulador aberto: `bash scripts/testa-apk.sh android/app/build/outputs/apk/release/app-release.apk`. Requer SDK/ADB, JDK 17 e Gradle 8.13. GitHub Actions gera artefato de APK e capturas em runs Android; não confundir build web em modo app com APK instalado.

## Deploy e gates
1. Commit somente na branch, CI com testes/build web e Android.
2. Preview Vercel conectado ao commit/branch; conferir estado READY e abrir a URL.
3. APK de teste separado; validar no emulador e aparelho físico quando disponível.
4. Registrar commit, resultados, URL de preview, link de artefato e riscos. Não haver promoção para production nem publicação de loja sem decisão do diretor criativo.

## Backlog técnico imediato
- Extrair dependências da campanha antiga das rotas de início e jogo. Introduzir pipeline de andares e pontos de entrada independentes.
- Implementar ficha, cristal e catálogo provisório sem transportar regra de três cartas/reroll como decisão oficial.
- Separar registros de mundo e progressão por continuidade. Criar testes antes de mudar o schema.
- Adicionar ferramenta para cenários determinísticos, hitboxes, telemetria e captura automática da nova slice.
