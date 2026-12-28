import { effect } from '@preact/signals';
import { createLabWorld, DEFAULT_LAB_CONFIG, normalizeLabConfig, type LabConfig } from './lab';
import { audio } from '../audio/audio';
import { chat, HINTS, LINES, MEMORY_TALKS, ROOM_LINES } from '../data/dialogues';
import { ENEMIES } from '../data/enemies';
import { ARMORS, CONSUMABLES, KEYS, MEMORIES, RINGS } from '../data/items';
import ossuario from '../data/levels/ossuario.json';
import patamar from '../data/levels/patamar.json';
import poco from '../data/levels/poco.json';
import type { Grant } from '../data/placements';
import { WEAPONS } from '../data/weapons';
import { device, glyph, Input } from '../input/input';
import { type Slot, writeSave } from '../platform/saves';
import { settings } from '../platform/settings';
import { loadAssets, loadBoneArms, loadLate, oldLook } from '../render/assets';
import { CRYPT, loadFolk, PIT, TOWN } from '../render/people';
import { wornBy } from '../render/character';
import { dress } from '../data/wardrobe';
import { GameView, type Quality } from '../render/gameview';
import { buildLevel, type Level } from '../sim/level';
import { initPhysics } from '../sim/physics';
import type { Save } from '../sim/save';
import { objective } from '../sim/story';
import type { SimEvent } from '../sim/types';
import { STEP, World } from '../sim/world';
import { focusLayer, navigate } from '../ui/focus';
import { ask, banner, close, dialog, fatal, layers, open, progress, readTime, say, screen, showBanner, showHint, subtitle, talk, toast, toasts, touched } from '../ui/state';

const levels: Record<string, Level> = { poco: buildLevel(poco), ossuario: buildLevel(ossuario), patamar: buildLevel(patamar) };
export const ROCAS: Record<string, { level: string; label: string }> = Object.fromEntries(Object.values(levels).flatMap((l) => l.points.filter((p) => p.kind === 'roca').map((p) => [p.id, { level: l.id, label: `${p.label}, ${l.name}` }])));
const QUALITY: Record<string, Quality> = { baixa: 0, média: 1, alta: 2 };

/** Junta simulação, imagem, som e interface, e cuida do ciclo de uma partida. */
export class Game {
  view!: GameView;
  input!: Input;
  world: World | null = null;
  save: Save | null = null;
  slot: Slot = 0;
  isLab = false;
  labConfig: LabConfig = { ...DEFAULT_LAB_CONFIG };
  private labLoadout: { equipped: Save['equipped']; skills: Save['hero']['skills'] } | null = null;
  labMetrics = { hits: 0, damageDealt: 0, damageTaken: 0, lastHit: 0, parries: 0, kills: 0, deaths: 0 };
  /** Atualização do HUD, chamada a cada quadro. */
  onFrame: (dt: number) => void = () => {};
  onHit: (e: Extract<SimEvent, { t: 'hit' }>) => void = () => {};
  /** Congela a simulação sem abrir menu (apresentação do chefe). */
  private hold = 0;
  private last = 0; private acc = 0; private idle = 0; private heart = 0; private autosave = 0; private wasFull = true;
  private dead = 0;
  /** Último objetivo anunciado e a espera até conferir de novo. */
  private goal = ''; private goalWait = 0;
  /** Desligado nos testes, que avançam o jogo passo a passo. */
  auto = true;

  async boot(canvas: HTMLCanvasElement) {
    try { this.view = new GameView(canvas); } catch { fatal.value = 'Este navegador não conseguiu abrir o WebGL 2. Tente atualizar o navegador ou ligar a aceleração gráfica.'; return; }
    this.input = new Input(canvas);
    this.input.onNav = navigate;
    this.input.onPause = () => { this.persist(); if (screen.value === 'game' && !layers.value.length && !this.dead) open('pause'); };
    this.input.onMenu = () => { if (!layers.value.length && !this.dead) open('character'); };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.persist(); fatal.value = this.isLab ? 'O navegador desligou a placa de vídeo desta página. Reinicie o laboratório.' : 'O navegador desligou a placa de vídeo desta página. Seu progresso está salvo.'; });
    addEventListener('resize', () => { this.view.resize(); this.redraw(); });
    for (const ev of ['pointerdown', 'keydown'] as const) addEventListener(ev, () => audio.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => audio.suspend(document.hidden));
    await Promise.all([initPhysics(), loadAssets((d, t) => { progress.value = d / t; })]);
    // O que aparece logo na primeira zona vem em segundo plano, com o título já na tela.
    setTimeout(() => void loadFolk(PIT).then(() => loadLate('guarda')), 1500);
    const auto = (): Quality => (device.value === 'touch' || (navigator.hardwareConcurrency || 4) <= 4 ? 1 : 2);
    let current = '';
    let visual = '';
    let cover = settings.value.coverFace;
    effect(() => { const v = settings.value.coverFace; if (v !== cover) { cover = v; if (this.view.world) this.view.rebuildHero(); } });
    effect(() => { const v = settings.value.visual; if (v !== visual) { visual = v; this.view.setVisual(v); } });
    effect(() => { const q = settings.value.quality; if (q !== current) { current = q; this.view.setQuality(q === 'auto' ? auto() : QUALITY[q]!); } });
    // Com menu aberto o mundo para e o ponteiro volta a aparecer.
    effect(() => {
      const playing = screen.value === 'game' && layers.value.length === 0;
      if (playing === this.input.playing) { requestAnimationFrame(focusLayer); return; }
      this.input.release();
      this.input.playing = playing;
      if (playing) { (document.activeElement as HTMLElement | null)?.blur(); this.input.lockPointer(); } else { this.input.unlockPointer(); requestAnimationFrame(focusLayer); }
    });
    effect(() => { void screen.value; void layers.value; requestAnimationFrame(focusLayer); });
    screen.value = 'title';
    audio.setMood('title');
    requestAnimationFrame(this.frame);
  }

  // --- Partida ---
  /** Entra na partida com os modelos da zona já na mão, para ninguém aparecer com o visual antigo. Se a rede falhar, entra assim mesmo. */
  async enter(slot: Slot, save: Save) {
    const at = save.world.checkpoint, zone = at ? ROCAS[at]!.level : 'poco', cast = oldLook() ? [] : zone === 'poco' ? PIT : zone === 'patamar' ? TOWN : CRYPT;
    progress.value = 1; screen.value = 'loading';
    await Promise.race([Promise.all([loadFolk(cast), cast === TOWN ? loadBoneArms() : null, loadLate(dress(wornBy(save)).model)]), new Promise((r) => setTimeout(r, 8000))]);
    this.start(slot, save);
  }
  start(slot: Slot, save: Save) {
    this.isLab = false;
    this.slot = slot; this.save = save;
    this.load();
    screen.value = 'game';
    if (!save.hero.classId) this.firstDraw();
  }
  /** Acorda no Poço sem classe: a Fia aparece e oferece as cartas. */
  private firstDraw() {
    talk(LINES.wake!, () => open('draw'));
  }
  classChosen() { this.persist(); this.load(); close('draw'); }
  /** Encontro independente de qualquer slot. */
  startLab(config: LabConfig = DEFAULT_LAB_CONFIG, reuseLoadout = false) {
    if (!reuseLoadout) this.labLoadout = null;
    this.isLab = true; this.labConfig = normalizeLabConfig(config);
    this.labMetrics = { hits: 0, damageDealt: 0, damageTaken: 0, lastHit: 0, parries: 0, kills: 0, deaths: 0 };
    layers.value = []; say([]); toasts.value = []; banner.value = null; showHint(null); dialog.value = null;
    this.load();
    screen.value = 'game';
    touched();
  }
  resetLab(config?: LabConfig) { this.startLab(config ?? this.labConfig, config === undefined); }
  restoreLab() {
    if (!this.isLab || !this.world) return;
    if (this.dead || this.world.player.hp <= 0) this.resetLab();
    else { this.world.restoreLabResources(); touched(); this.redraw(); }
  }
  /** Monta a zona do último ponto de descanso. */
  load() {
    const from = this.world?.level.id;
    this.world?.free();
    if (this.isLab) {
      this.world = createLabWorld(this.labConfig); this.save = this.world.save;
      if (this.labLoadout) {
        this.save.equipped = structuredClone(this.labLoadout.equipped);
        this.save.hero.skills = [...this.labLoadout.skills];
        this.world.applyLoadout(); this.world.restoreLabResources();
      }
    }
    else {
      const s = this.save!;
      const id = s.world.checkpoint ? ROCAS[s.world.checkpoint]!.level : 'poco';
      s.world.level = id;
      this.world = new World(levels[id]!, s);
    }
    const s = this.save!, id = this.world.level.id;
    this.view.cinematic = null;
    this.view.setWorld(this.world);
    this.view.warmup();
    this.acc = 0; this.dead = 0; this.hold = 0; this.goal = ''; this.goalWait = 4.5;
    if (!this.isLab && from !== id && s.hero.classId) { showBanner({ title: this.world.level.name, tone: 'zona' }, 3400); if (id === 'ossuario' && !s.world.flags.said_ossuario) { s.world.flags.said_ossuario = true; say(LINES.ossuaryArrive!); } }
    this.redraw();
  }
  travel(checkpoint: string) {
    this.save!.world.checkpoint = checkpoint;
    this.persist();
    layers.value = [];
    this.load();
  }
  quit() {
    this.persist();
    layers.value = []; say([]); toasts.value = []; banner.value = null; showHint(null); dialog.value = null;
    this.world?.free(); this.world = null; this.save = null;
    this.isLab = false;
    screen.value = 'title';
    audio.setMood('title');
  }
  persist() { this.autosave = 0; if (this.isLab) return Promise.resolve(); if (this.save) { this.autosave = 0; return writeSave(this.slot, this.save); } return Promise.resolve(); }
  /** Depois de trocar equipamento, Dom, técnica ou nível em um menu. */
  changed(look = false) {
    this.world!.applyLoadout();
    if (this.isLab && this.save) {
      const s = this.save;
      this.labConfig = { ...this.labConfig, weapon: s.equipped.weapon || null, gift: s.hero.gift };
      this.labLoadout = { equipped: structuredClone(s.equipped), skills: [...s.hero.skills] };
    }
    if (look) this.view.rebuildHero();
    void this.persist();
    touched();
    this.redraw();
  }
  private redraw() { this.idle = 1; }

  // --- Quadro ---
  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0);
    this.last = now;
    if (!this.auto) return;
    this.tick(dt);
  };
  /** Um menu está usando o motor gráfico para desenhar o boneco, com o fundo fechado por cima da cena. */
  covered = false;
  tick(dt: number) {
    this.input.poll(dt);
    audio.update();
    const w = this.world;
    if (screen.value !== 'game' || !w) return;
    const paused = layers.value.length > 0;
    if (paused) {
      if (this.covered) return;
      // Atrás de um menu basta um quadro de vez em quando.
      this.idle += dt;
      if (this.idle < (layers.value.at(-1) === 'dialog' ? 0.03 : 0.25)) return;
      const step = this.idle; this.idle = 0;
      this.view.render(Math.min(0.1, step), 1, { x: 0, y: 0 }, layers.value.at(-1) === 'dialog' ? Math.min(0.1, step) : 0);
      this.onFrame(step);
      return;
    }
    this.input.lockedOn = w.player.lock !== null;
    let simDt = 0;
    if (this.hold > 0) {
      this.hold -= dt;
      const skip = this.input.intent(this.view.yaw, true).pressed.size > 0;
      if (skip) this.hold = Math.min(this.hold, 0);
      if (this.hold <= 0) this.view.cinematic = null;
      simDt = dt;
    } else {
      this.acc += dt * 1000;
      let n = 0;
      while (this.acc >= STEP && n < 4) {
        w.step(this.input.intent(this.view.yaw, n === 0));
        this.acc -= STEP; n++; simDt += STEP / 1000;
        this.drain(w);
        if (this.world !== w || layers.value.length || this.hold > 0) { this.acc = 0; break; }
      }
      if (n === 4) this.acc = Math.min(this.acc, STEP);
    }
    if (this.world !== w) return;
    if (this.dead > 0) this.afterlife(dt);
    if (this.world !== w) return;
    this.view.render(dt, Math.min(1, this.acc / STEP), this.input.takeLook(), w.slowMs > 0 ? simDt * 0.5 : dt);
    this.signs(w, dt);
    this.onFrame(dt);
    this.autosave += dt;
    if (this.autosave > 30) void this.persist();
  }
  /** Anuncia o objetivo ao entrar em uma zona e sempre que ele muda, fora de luta. */
  private guide(w: World, dt: number) {
    if (this.isLab) return;
    this.goalWait -= dt;
    if (this.goalWait > 0 || this.dead > 0 || !w.save.hero.classId || w.inCombat() || subtitle.value || banner.value) return;
    this.goalWait = 1;
    const now = objective(w.save);
    if (now !== this.goal) { this.goal = now; toast('Objetivo', { text: now, color: '#F7E3A1', ms: 7000 }); }
  }
  private signs(w: World, dt: number) {
    const p = w.player;
    this.guide(w, dt);
    audio.zone = w.level.id; audio.setMood(w.bossActive ? 'boss' : w.inCombat() ? 'combat' : w.level.id === 'patamar' ? 'refuge' : 'explore');
    if (p.hp > 0 && p.hp < w.stats.maxHp * 0.3) { this.heart -= dt; if (this.heart <= 0) { this.heart = 0.95; audio.heart(); } }
    const full = p.energy >= w.stats.maxEn * 0.99;
    if (full && !this.wasFull) audio.full();
    this.wasFull = full;
  }
  drain(w: World) {
    const list = w.events;
    w.events = [];
    for (const e of list) { this.view.handle(e); audio.handle(e, w, this.view.yaw); this.react(e, w); }
  }
  private afterlife(dt: number) {
    this.dead += dt;
    const skip = this.dead > 0.8 && ['light', 'interact', 'dodge'].some((a) => this.input.intent(0, false).held.has(a as 'light'));
    if (this.dead < 2.5 && !skip) return;
    if (this.isLab) { banner.value = null; this.load(); touched(); return; }
    const s = this.save!, f = s.world.flags, third = Number(f.deaths_cravo ?? 0) >= 3 && !f.said_third, nun = Number(f.deaths_catraca ?? 0) >= 3 && !f.said_catraca;
    banner.value = null;
    this.load();
    if (s.stats.deaths === 1) say([...LINES.firstDeath!, ...(s.world.bloodstain ? LINES.firstDeathThreads! : [])]);
    else if (third) { s.world.flags.said_third = true; say(LINES.cravoThird!); }
    else if (nun) { f.said_catraca = true; say(LINES.catracaThird!); }
  }

  private react(e: SimEvent, w: World) {
    const s = w.save, rumble = this.input.rumble.bind(this.input);
    if (this.isLab) {
      const m = this.labMetrics;
      switch (e.t) {
        case 'hit':
          if (e.to === 0) m.damageTaken += e.amount;
          else if (e.from === 0) { m.hits++; m.lastHit = e.amount; m.damageDealt += e.amount; }
          break;
        case 'parry': m.parries++; break;
        case 'death': m.kills++; return;
        case 'playerDead': m.deaths++; this.dead = 0.001; showBanner({ title: 'DERROTA — TESTE', sub: 'Reiniciando o encontro', tone: 'morte' }, 2400); return;
        case 'boss': if (e.phase === 'down') showBanner({ title: 'Alvo derrotado', tone: 'vitoria' }, 1800); return;
        case 'elite': showBanner({ title: 'Alvo derrotado', tone: 'vitoria' }, 1800); return;
        case 'message': case 'postureBreak': case 'secondChance': break;
        default: return;
      }
    }
    switch (e.t) {
      case 'save': void this.persist(); break;
      case 'hit': this.onHit(e); if (e.to === 0) rumble(e.blocked ? 0.3 : e.heavy ? 1 : 0.6, e.heavy ? 260 : 130); else if (e.crit || e.heavy) rumble(0.45, 100); break;
      case 'parry': rumble(0.9, 120); break;
      case 'postureBreak': rumble(0.7, 200); break;
      case 'message': toast(e.text, { ms: 2200 }); break;
      case 'loot': e.gives.forEach((g) => announce(g)); break;
      case 'hint': { const h = HINTS[e.room]; if (h) showHint(h.replace(/\{(\w+)\}/g, (_, a: string) => glyph(a)), 12000); if (ROOM_LINES[e.room] && !s.world.flags[`said_${e.room}`]) { s.world.flags[`said_${e.room}`] = true; say(ROOM_LINES[e.room]!); } break; }
      case 'threads': if (!s.world.flags.said_fios) { s.world.flags.said_fios = true; toast('Você ganhou Fios', { text: 'Gaste em uma Roca para subir de nível. Se morrer, eles ficam no lugar da queda.', color: '#F7E3A1', ms: 7000 }); } break;
      case 'secondChance': showBanner({ title: 'Segunda Chance', tone: 'zona' }, 1600); break;
      case 'rest': { const lines = this.restTalk(s); setTimeout(() => { if (this.world !== w) return; if (lines) talk(lines, () => open('roca')); else open('roca'); }, e.first ? 900 : 350); if (e.first) toast('Roca acesa', { text: 'Se morrer, você volta para cá.', color: '#F7E3A1' }); break; }
      case 'talk': this.converse(e.npc, s); break;
      case 'wheel': open('wheel'); break;
      case 'elevator':
        if (e.id !== 'elev_h4') this.travel('patamar:H1');
        else if (s.world.flags.bento) open('lift');
        else talk(LINES.elevatorUp!, () => ask('Descer de volta ao Poço dos Descartados?', 'Descer', () => this.travel('poco:P12')));
        break;
      case 'elite': showBanner({ title: 'Porta-Osso caiu', tone: 'vitoria' }, 3600); setTimeout(() => { if (this.world === w && s.hero.stages[s.hero.classId!]?.stage !== 2) say(LINES.portaOsso!); }, 3200); rumble(0.8, 260); break;
      case 'trap': break;
      case 'boss': this.bossBeat(e, w); break;
      case 'playerDead': this.dead = 0.001; showHint(null); showBanner({ title: 'DEVOLVIDO', sub: s.world.bloodstain ? `${s.world.bloodstain.threads.toLocaleString('pt-BR')} Fios ficaram onde você caiu` : 'A Roda mandou você de volta', tone: 'morte' }, 2600); break;
      default: break;
    }
  }
  private bossBeat(e: Extract<SimEvent, { t: 'boss' }>, w: World) {
    const s = w.save, def = ENEMIES[e.id]!;
    if (e.phase === 'intro') {
      if (s.world.flags[`intro_${e.id}`]) { this.view.cinematic = null; return; }
      s.world.flags[`intro_${e.id}`] = true;
      // A apresentação dura o que as falas pedem; qualquer botão pula.
      const lines = LINES[`${e.id}Intro`]!, time = lines.reduce((a, l) => a + readTime(l), 0) / 1000;
      this.hold = time;
      if (this.view.cinematic) this.view.cinematic.until += time - 3.4;
      showBanner({ title: def.name, sub: def.title, tone: 'chefe' }, 3400);
      say(lines);
      showHint(null);
    } else if (e.phase === 'down') {
      showBanner({ title: `${def.name} caiu`, sub: e.id === 'cravo' ? 'O caminho para fora do Poço está aberto' : 'O Ossuário ficou em silêncio', tone: 'vitoria' }, 5200);
      say(LINES[`${e.id}Defeat`]!);
    } else { const l = LINES[e.id + (e.phase === 'two' ? 'Two' : 'Three')]; if (l) say(l); }
  }
  /** O que Fia tem a dizer ao descansar: a explicação da primeira Roca ou a conversa de uma Lembrança nova. */
  private restTalk(s: Save) {
    const f = s.world.flags;
    // Quem já passou por Cravo em um save antigo não precisa da explicação.
    if (!f.said_roca) { f.said_roca = true; if (!s.world.bossesDown.length) return LINES.firstRoca!; }
    const id = s.world.memories.find((m) => MEMORY_TALKS[m] && !f[`fia_${m}`]);
    if (!id) return null;
    f[`fia_${id}`] = true;
    return MEMORY_TALKS[id]!;
  }
  /** Conversa livre com quem mora no Patamar. */
  chat(npc: 'zita' | 'bento' | 'tome') {
    const w = this.save!.world;
    talk(chat(npc, { catraca: w.bossesDown.includes('catraca'), zita: !!w.flags.zita }), npc === 'bento' ? () => open('forge') : undefined);
  }
  private converse(npc: string, s: Save) {
    const f = s.world.flags, after = s.world.bossesDown.includes('catraca');
    /** Fala que só acontece uma vez. */
    const once = (flag: string, lines: string, done?: () => void) => { if (f[flag]) return false; f[flag] = true; talk(LINES[lines]!, done); return true; };
    if (npc === 'npc_zita') { if (!once('zita', 'zitaArrive') && !(after && once('zita_catraca', 'zitaAfter'))) this.chat('zita'); }
    else if (npc === 'npc_tome') { if (!once('tome', 'tome') && !(after && once('tome_catraca', 'tomeAfter'))) this.chat('tome'); }
    else if (once('bento', 'bento')) { /* a polia vai para o elevador */ }
    else if (after && once('bento_contrapeso', 'bentoAfter', () => open('end'))) { /* fim desta versão */ }
    else if (s.world.lit.includes('ossuario:O1') || !once('bento_forja', 'bentoLift', () => open('forge'))) open('forge');
    void this.persist();
  }
}
function announce(g: Grant) {
  if (g.type === 'ticket') toast(g.n > 1 ? `${g.n} Fichas do Destino` : 'Ficha do Destino', { text: 'Vale um giro na Roda da Nona Zita, no Patamar. Cada giro dá um Dom.', color: '#FFC24A' });
  else if (g.type === 'weapon') toast(WEAPONS[g.id]!.name, { text: `${WEAPONS[g.id]!.text} Para usar, abra Personagem e depois Equipamento.`, color: '#58B7FF' });
  else if (g.type === 'armor') toast(ARMORS[g.id]!.name, { text: `Defesa ${ARMORS[g.id]!.defense}. Para vestir, abra Personagem e depois Equipamento.`, color: '#E0A15A' });
  else if (g.type === 'ring') toast(RINGS[g.id]!.name, { text: `${RINGS[g.id]!.text} Para usar, abra Personagem e depois Equipamento.`, color: RINGS[g.id]!.color });
  else if (g.type === 'consumable') toast(`${CONSUMABLES[g.id]!.name} ×${g.n}`, { text: CONSUMABLES[g.id]!.text });
  else if (g.type === 'key') toast(KEYS[g.id]!.name, { text: KEYS[g.id]!.text });
  else if (g.type === 'memory') toast(`Lembrança: ${MEMORIES[g.id]!.name}`, { text: `${MEMORIES[g.id]!.text} Descanse em uma Roca para falar disso com Fia.`, ms: 9000, color: '#F3EBDD' });
  else toast('Gota de Seiva', { text: 'Seu Cantil ganhou mais uma carga de cura.', color: '#8BE0A8' });
}
export const game = new Game();
