import { ROCAS, game } from '../game/game';
import type { ClassId } from '../data/types';
import { settings } from '../platform/settings';
import { floorAt } from '../sim/level';
import { newSave } from '../sim/save';
import type { Action, Intent } from '../sim/types';
import { chooseCard } from '../sim/wheel';
import { STEP } from '../sim/world';
import * as state from '../ui/state';

/** Atalhos para os testes automáticos. Não entra na versão publicada. */
export function install() {
  const api = {
    game, state, settings, ROCAS,
    /** Começa direto no Poço com a classe pedida. */
    quick(classId: ClassId = 'espadachim', gift = 'mao_leve', checkpoint: string | null = null) {
      const s = newSave('teste', 'Teste', { skin: 2, hair: 0, cloth: 0 }, 7);
      s.wheel.hand = [{ classId, gift }];
      chooseCard(s, 0);
      s.world.checkpoint = checkpoint;
      if (checkpoint) s.world.lit.push(checkpoint);
      game.start(0, s);
      return game.persist();
    },
    /** Estágio e caminho da classe em uso, com as técnicas novas nos espaços. */
    evolve(stage: 1 | 2 | 3, path: string, skills: (string | null)[] = []) {
      const s = game.save!;
      s.hero.stages[s.hero.classId!] = { stage, branch: path };
      skills.forEach((id, i) => { if (id) s.hero.skills[i] = id; });
      game.changed(true);
    },
    teleport(room: string, fx = 0.5, fz = 0.5, yaw?: number) {
      const w = game.world!, r = w.level.rooms[room]!, x = r.x0 + (r.x1 - r.x0) * fx, z = r.z0 + (r.z1 - r.z0) * fz, p = w.player;
      p.pos = { x, y: floorAt(r, x, z) + 0.02, z }; p.prev = { ...p.pos };
      if (yaw !== undefined) { p.yaw = p.prevYaw = (yaw * Math.PI) / 180; game.view.yaw = p.yaw; }
      game.view.snap();
    },
    /** Avança a simulação sem esperar o relógio e desenha só o último quadro. */
    step(ms: number, o: { x?: number; z?: number; press?: Action[]; hold?: Action[] } = {}, draw = true) {
      const w = game.world!;
      for (let t = 0, first = true; t < ms && game.world === w; t += STEP, first = false) {
        const i: Intent = { move: { x: o.x ?? 0, z: o.z ?? 0 }, camYaw: game.view.yaw, pressed: new Set(first ? o.press : []), held: new Set(o.hold), sprint: false, assist: false };
        w.step(i); game.drain(w);
      }
      if (draw && game.world === w) this.draw(ms);
    },
    draw(ms = 16) { for (let t = 0; t < Math.min(ms, 400); t += 50) game.view.render(0.05, 1, { x: 0, y: 0 }); game.onFrame(0.05); },
    perf() { const v = game.view; return { calls: v.drawCalls, tris: v.triangles, quality: v.quality }; },
  };
  (window as unknown as { __game: typeof api }).__game = api;
}
