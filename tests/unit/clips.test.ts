import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import { SKILLS } from '../../src/data/skills';

it('todo gesto pedido por inimigo ou técnica existe em anims.glb', () => {
  const file = readFileSync('public/assets/anims.glb'), json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { animations: { name: string }[] }, have = new Set(json.animations.map((a) => a.name));
  const want = [...Object.values(ENEMIES).flatMap((e) => [e.idle, e.walk, e.death, ...e.moves.flatMap((m) => m.steps.map((s) => s.clip))]), ...Object.values(SKILLS).map((s) => s.clip)];
  expect([...new Set(want)].filter((c) => c && !have.has(c))).toEqual([]);
});
