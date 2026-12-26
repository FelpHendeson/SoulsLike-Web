# 10. Arquitetura técnica

## Escolhas

Versões consultadas no npm em 24/12/2026. Fixar no `package.json`. Se duas não combinarem, baixar a menos central e anotar em `docs/decisoes.md`.

| Peça | Escolha | Por quê |
| --- | --- | --- |
| Linguagem | TypeScript 7.1.2, modo estrito | Dados de jogo tipados |
| Build | Vite 8.4.6 | Simples e estático |
| 3D | three 0.188.0 com `WebGLRenderer` (WebGL 2) | Funciona em mais aparelhos. O `WebGPURenderer` existe, mas pode ser mais lento em algumas cenas, e este jogo não precisa dele |
| Física | @dimforge/rapier3d-compat 0.21.0 | Só cenário, cápsulas e raios |
| Interface | preact 11.3.0 e @preact/signals 2.12.0 | Leve; o HUD lê sinais |
| Save | idb 8.0.4 (IndexedDB) | Local e sem conta |
| Validação | zod 4.6.7 | Save e dados |
| PWA | vite-plugin-pwa 2.0.0 | Instalar e jogar offline |
| Modelos | @gltf-transform/cli 4.5.1 | Só no build |
| Testes | vitest 5.1.2 e @playwright/test 1.66.1 | Regras e jogo real |

Sem servidor, sem conta e sem análise de uso na versão 1. Publicação como site estático.

## Regras de arquitetura

1. **Simulação separada da imagem.** `src/sim` não importa three, DOM nem áudio. Roda em teste, sem tela.
2. **Passo fixo de 60 Hz**, com interpolação na imagem. No máximo 4 passos por quadro; o excesso é descartado.
3. **Conteúdo é dado.** Classe, golpe, inimigo, item, sala e diálogo ficam em `src/data`. Um golpe novo não deve exigir código novo.
4. **Um número mora em um lugar.** A interface lê dos mesmos dados que a regra.
5. **Aleatoriedade com semente**, separada: sorteio, combate e cenário.
6. **Entrada vira intenção.** Teclado, gamepad e toque produzem o mesmo objeto `Intent`; a simulação não sabe qual foi usado.
7. **Comunicação por eventos** da simulação para imagem, som e interface. Nunca o contrário, exceto por `Intent` e comandos de menu.

## Pastas

```txt
src/
  main.ts            inicialização e laço
  sim/               mundo, atores, combate, IA, progressão, sorteio, save (esquema)
  data/              classes, skills, dons, weapons, armors, rings, enemies, bosses,
                     wheel, shop, dialogues, levels/*.json
  render/            cena, câmera, materiais, personagem, montagem de sala, efeitos, painéis
  input/             teclado, gamepad, toque, remapeamento, intent
  audio/             sintetizador, música, eventos
  ui/                hud, telas, componentes, sistema (Janela)
  platform/          save, qualidade, pwa, tela cheia
  debug/             painel e API de teste (fora da versão publicada)
scripts/             build de modelos, validação de dados, simulação de equilíbrio
tests/               unit/ e e2e/
docs/                cópia destas specs e decisoes.md
```

## Tipos centrais

```ts
type Intent = {
  move: { x: number; y: number };
  look: { x: number; y: number };
  pressed: Set<Action>;   // apertado neste passo
  held: Set<Action>;      // mantido
};

type Attack = {
  id: string; clip: string;
  windup: number; active: number; recovery: number;  // ms
  motion: number;         // multiplicador
  posture: number; stamina?: number; energy?: number;
  kind: 'light' | 'heavy' | 'unblockable';
  shape: HitShape;        // arco, cápsula, círculo, linha, anel, projétil
  effects?: Effect[];     // estado, empurrão, cura, zona, avanço, invocação
  chain?: string[];
};

type SimEvent =
  | { t: 'hit'; from: Id; to: Id; amount: number; crit: boolean; pos: Vec3 }
  | { t: 'parry' | 'perfectDodge' | 'postureBreak' | 'death'; id: Id }
  | { t: 'telegraph'; id: Id; attack: string; ms: number }
  | { t: 'loot' | 'levelUp' | 'evolve' | 'spin'; data: unknown };
```

`Effect` é uma lista fechada de blocos combináveis: `damage`, `status`, `knockback`, `heal`, `shield`, `buff`, `dash`, `teleport`, `projectile`, `zone`, `summon`, `pull`, `link` e `counter`. Todas as técnicas da página 04 e os Dons ativos da 05 devem sair deles.

A expansão (páginas 13 a 17) acrescenta seis blocos: `mark`, `trap`, `transform`, `copyAttack`, `randomFace` e `wall`. Classes, famílias de arma, posturas, versos, Relíquias, Nós e bênçãos são dados com uma lista de **modificadores**: `{ stat, op: 'add' | 'mul', value, when? }`. `when` usa um conjunto fechado de condições, como vida abaixo de um valor, contra chefe, depois de aparo e sala escura. A conta de dano consulta uma única lista de modificadores, venha de onde vier.

## Combate

- Colisão de golpe própria, fora do Rapier: forma do golpe contra a cápsula do alvo, a cada passo da fase ativa, com o caminho entre o passo anterior e o atual. Cada golpe acerta cada alvo uma vez.
- Ordem dentro do passo: entrada, IA, ações, movimento, golpes, dano, estados, mortes, eventos.
- Ordem de checagem ao ser atingido: invulnerável, aparo, bloqueio, escudos, dano.
- Personagem com cápsula de raio 0,4 e altura 1,8. O controlador de personagem do Rapier sobe rampas de até 35 graus e degraus de 0,3 m.
- IA navega por um grafo de salas e portas, com desvio local. As salas são convexas, então não há malha de navegação.

## Save

Três espaços, em IndexedDB, com cópia do save anterior de cada um. Gravar ao descansar, coletar, girar, comprar, evoluir, abrir atalho, vencer chefe, morrer e quando a página fica oculta. Exportar e importar em arquivo.

```ts
type Save = {
  version: 1; id: string; createdAt: string; playtimeMs: number;
  hero: { name: string; look: Look; level: number; threads: number;
          attrs: Record<Attr, number>; classId: ClassId;
          stages: Partial<Record<ClassId, { stage: 1 | 2 | 3; branch?: string }>>;
          skills: (string | null)[]; gift: string | null };
  gifts: Record<string, 0 | 1 | 2 | 3>;
  classesFound: ClassId[];
  wheel: { rng: number; sinceA: number; sinceS: number; classSpins: number };
  tickets: number;
  items: { weapons: OwnedWeapon[]; armors: string[]; rings: string[];
           consumables: Record<string, number>; keys: string[]; flaskMax: number };
  equipped: { weapon: string; armor: string; rings: [string?, string?]; quick: (string | null)[] };
  world: { checkpoint: string; lit: string[]; opened: string[]; looted: string[];
           bossesDown: string[]; elitesDown: string[]; memories: string[];
           bloodstain?: { level: string; pos: [number, number, number]; threads: number };
           flags: Record<string, boolean>; lap: number };
  stats: { deaths: number; parries: number; kills: number };
  titles: { owned: string[]; active: string | null };
};
```

**Versão 2, com a expansão.** Nada muda no que a versão 1 já grava. A migração acrescenta os campos abaixo, vazios, e o estágio de classe passa a aceitar 4.

```ts
type SaveV2 = Omit<Save, 'version'> & {
  version: 2;
  subclass: ClassId | null;
  trueName: string | null;
  precepts: Record<string, number>;           // progresso por ID de Preceito
  echoes: Record<string, 0 | 1 | 2 | 3>; echo: string | null;
  wovenGifts: string[];
  stance: 'first' | 'water' | 'crooked' | 'north';
  verses: string[]; song: [string, string, string] | null;
  relics: string[]; relic: string | null; debt: number;
  knots: string[];
  tasks: { active: { id: string; progress: number }[]; done: number };
  rifts: { cleared: string[]; spindleBest: Record<string, number> };
  recipes: string[]; ingredients: Record<string, number>; meal: string | null;
  diary: number[]; tableVisits: number; quests: Record<string, string>;
  learned: string[]; forged: { shape: string; effect: string }[];  // Sem-Classe
  devoured: string[];
};
```

Toda mudança de formato sobe `version` e ganha uma migração com teste. Save inválido nunca é apagado: oferecer a cópia anterior ou exportar.

## Metas de desempenho

|  | Celular intermediário de 2022 | Desktop com vídeo integrado |
| --- | --- | --- |
| Quadros por segundo | 60 desejado, 30 mínimo estável | 60 |
| Chamadas de desenho | até 150 | até 300 |
| Triângulos visíveis | até 250 mil | até 600 mil |
| Resolução | proporção de pixel até 1,5 | até 2 |
| Sombra | 1 luz, 1024, só personagens; mancha simples no nível baixo | 1 luz, 2048 |
| Luzes dinâmicas | 2 | 6 |
| Inimigos ativos | 6 | 8 |

**Primeiro download até 12 MB** (código, interface, prólogo e Poço); **total até 40 MB**. As outras zonas carregam em segundo plano.

**Qualidade automática:** três níveis. Medir a mediana de 120 quadros; se passar de 20 ms, baixar primeiro a resolução, depois sombra, depois partículas. Só subir de nível fora de combate.

**Técnicas obrigatórias:** instâncias para peças repetidas; malhas do personagem unidas; mostrar só a sala atual e as vizinhas; reaproveitar projéteis e partículas; nenhuma alocação por quadro no laço quente; compilar materiais na tela de carregamento.

## Navegador

- Suporte: as duas versões mais recentes de Chrome, Edge, Firefox e Safari; iOS 17 em diante; Android com WebGL 2.
- `viewport-fit=cover`, sem zoom por gesto na área de jogo, sem menu de toque longo e sem rolagem.
- Botão de tela cheia onde existir. No iPhone, sugerir instalar na tela inicial.
- Pausar ao perder o foco, ocultar a aba ou desconectar o gamepad. Tratar perda do contexto WebGL com aviso e recarga da cena.
- Travar o ponteiro do mouse só após clique; soltar em qualquer menu.

## API de teste

Só em desenvolvimento e teste, em `window.__game`: `state()`, `teleport(sala)`, `give(item)`, `setLevel(n)`, `spawn(id)`, `win(chefe)`, `seed(n)`, `step(ms)` e `intent(parcial)`. Um teste garante que ela não vai na versão publicada.
