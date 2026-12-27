import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import { CHOREO, COMMON, MANNER, MOVES, moveOf, SKILL_MOVES } from '../../src/data/moves';
import { SKILLS } from '../../src/data/skills';
import { FAMILIES } from '../../src/data/weapons';

const read = (path: string) => { const file = readFileSync(path); return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()); };
const steps = Object.values(ENEMIES).flatMap((e) => e.moves.flatMap((m) => [...m.steps, ...(m.phase2 ?? [])]));

it('todo gesto pedido por inimigo ou técnica existe em anims.glb', () => {
  const have = new Set((read('public/assets/anims.glb').animations as { name: string }[]).map((a) => a.name));
  const want = [...Object.values(ENEMIES).flatMap((e) => [e.idle, e.walk, e.death]), ...steps.map((s) => s.clip), ...Object.values(SKILLS).map((s) => s.clip)];
  expect([...new Set(want)].filter((c) => c && !have.has(c))).toEqual([]);
  expect([...new Set(want)].filter((c) => c && !COMMON[c])).toEqual([]);
});
it('moves.glb traz todos os movimentos da lista, na mesma duração em que o golpe foi marcado', () => {
  const at = (read('public/assets/moves.glb').nodes as { extras?: { moves?: Record<string, [number, number]> } }[]).find((n) => n.extras?.moves)!.extras!.moves!;
  expect(Object.keys(at).sort()).toEqual(Object.keys(MOVES).sort());
  for (const n of Object.keys(MOVES) as (keyof typeof MOVES)[]) { const hit = moveOf(n).hit; if (hit) { expect(hit[0], n).toBeLessThan(hit[1]); expect(hit[1], n).toBeLessThan(at[n]![1]); } }
  const used = [COMMON, SKILL_MOVES, ...Object.values(CHOREO), ...Object.values(MANNER)].flatMap((o) => Object.values(o));
  expect(used.filter((n) => !(n in MOVES))).toEqual([]);
});
it('todo golpe de arma e de inimigo tem coreografia própria, com o instante do corte marcado', () => {
  for (const f of [...Object.keys(FAMILIES), 'lamina']) for (const id of ['leve1', 'leve2', 'leve3', 'pesado', 'critico']) expect(moveOf(CHOREO[f]![id]!).hit, `${f} ${id}`).toBeDefined();
  const foes = Object.entries(CHOREO).filter(([who]) => !(who in FAMILIES) && who !== 'lamina').map(([, c]) => c);
  for (const s of steps) expect(foes.some((c) => c[s.id] && moveOf(c[s.id]!).hit), s.id).toBe(true);
});
