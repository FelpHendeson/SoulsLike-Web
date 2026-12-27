import { beforeAll, describe, expect, it } from 'vitest';
import { chat, type Choice, HINTS, type Line, LINES, MEMORY_TALKS, ROOM_LINES } from '../../src/data/dialogues';
import { GUIDE } from '../../src/data/guide';
import { MEMORIES } from '../../src/data/items';
import { PANELS } from '../../src/data/prologue';
import { SKILLS } from '../../src/data/skills';
import { GIFTS } from '../../src/data/wheel';
import { initPhysics } from '../../src/sim/physics';
import { newSave } from '../../src/sim/save';
import { objective, recap } from '../../src/sim/story';
import { advance, answer, dialog, talk } from '../../src/ui/state';
import { World } from '../../src/sim/world';
import { levels, run, saveWith } from './helpers';

const flat = (l: Line[]): Line[] => l.flatMap((x) => [x, ...(x.choices ?? []).flatMap((c: Choice) => flat(c.then ?? []))]);
const chats = (['zita', 'bento', 'tome'] as const).flatMap((n) => [true, false].flatMap((v) => chat(n, { catraca: v, zita: v })));
const spoken = flat([...Object.values(LINES).flat(), ...Object.values(MEMORY_TALKS).flat(), ...Object.values(ROOM_LINES).flat(), ...chats]);

describe('textos', () => {
  it('nenhum balão passa de 140 caracteres', () => {
    for (const l of [...spoken, ...PANELS.flatMap((p) => p.text)]) expect(l.text.length, l.text).toBeLessThanOrEqual(140);
    for (const l of spoken) for (const c of l.choices ?? []) expect(c.say.length, c.say).toBeLessThanOrEqual(45);
  });
  it('dicas e comentários apontam para salas que existem, e cada Lembrança tem conversa', () => {
    const rooms = Object.values(levels).flatMap((l) => Object.keys(l.rooms));
    for (const id of [...Object.keys(HINTS), ...Object.keys(ROOM_LINES)]) expect(rooms, id).toContain(id);
    expect(Object.keys(MEMORY_TALKS).sort()).toEqual(Object.keys(MEMORIES).sort());
  });
  it('técnicas e Dons falam em porcentagem, e o Guia explica o que ela quer dizer', () => {
    for (const x of [...Object.values(SKILLS), ...Object.values(GIFTS)]) expect(x.text, x.name).not.toMatch(/\d×/);
    expect(GUIDE.flatMap((g) => g.items.map(([n]) => n))).toContain('Dano 100%');
  });
});

describe('conversas', () => {
  it('uma pergunta com stay volta sem a opção usada; a despedida encerra', () => {
    let ended = false;
    talk(chat('zita', { catraca: false, zita: true }), () => { ended = true; });
    const first = dialog.value!.lines[0]!, n = first.choices!.length;
    answer(first.choices![0]!); expect(dialog.value!.lines[0]!.choices).toBeUndefined();
    advance(); expect(dialog.value!.lines[0]!.choices).toHaveLength(n - 1);
    answer(dialog.value!.lines[0]!.choices!.at(-1)!);
    expect(dialog.value).toBeNull(); expect(ended).toBe(true);
  });
  it('uma resposta sem stay segue a história', () => {
    talk(LINES.bento!); advance();
    answer(dialog.value!.lines[0]!.choices![1]!); advance();
    expect(dialog.value!.lines[0]!.text).toContain('Pronto'); advance(); advance();
    expect(dialog.value).toBeNull();
  });
});

describe('objetivo', () => {
  it('acompanha a campanha do Poço ao fim da versão', () => {
    const s = newSave('x', 'Teste', { skin: 0, hair: 0, cloth: 0 }, 1), seen = [objective(s)], w = s.world;
    const step = (fn: () => void) => { fn(); seen.push(objective(s)); };
    step(() => { s.hero.classId = 'mago'; }); step(() => { w.lit.push('poco:P4'); }); step(() => { w.bossesDown.push('cravo'); });
    step(() => { w.level = 'patamar'; }); step(() => { w.flags.zita = true; }); step(() => { w.flags.bento = true; });
    step(() => { w.level = 'ossuario'; w.lit.push('ossuario:O1'); }); step(() => { w.bossesDown.push('catraca'); }); step(() => { w.flags.bento_contrapeso = true; });
    expect(new Set(seen).size).toBe(seen.length);
    expect(recap(s).length).toBeGreaterThan(6);
  });
});

beforeAll(initPhysics);
describe('dicas', () => {
  it('a dica da sala em que se morreu aparece de novo na volta', () => {
    const s = saveWith(), hints = (w: World) => run(w, 200).filter((e) => e.t === 'hint').length;
    const w = new World(levels.poco, s, 1);
    expect(hints(w)).toBe(1); expect(hints(w)).toBe(0);
    w.killPlayer(); expect(hints(w)).toBe(0);
    expect(hints(new World(levels.poco, s, 1))).toBe(1);
  });
});
