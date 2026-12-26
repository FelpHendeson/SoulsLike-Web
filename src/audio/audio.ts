import { effect, signal } from '@preact/signals';
import { settings } from '../platform/settings';
import type { SimEvent } from '../sim/types';
import type { World } from '../sim/world';
import { angleDiff, clamp, dist2d, type V3, yawTo } from '../sim/math';

export const caption = signal('');
type Mood = 'none' | 'title' | 'explore' | 'refuge' | 'combat' | 'boss';

/** Todo o som é sintetizado: ataque, corpo e cauda em camadas curtas. */
class GameAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private music!: GainNode; private ui!: GainNode; private wet!: GainNode;
  private noise!: AudioBuffer;
  private mood: Mood = 'none';
  private layers: Record<'pad' | 'bass' | 'drum' | 'lead', GainNode> | null = null;
  private nextBeat = 0; private beat = 0;
  private captionTimer = 0;

  /** Os navegadores só liberam som depois de um toque. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.ratio.value = 6; limiter.connect(c.destination);
    const bus = (to: AudioNode) => { const g = c.createGain(); g.connect(to); return g; };
    this.master = bus(limiter); this.sfx = bus(this.master); this.music = bus(this.master); this.ui = bus(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Reverberação de pedra: ruído que decai.
    const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2; }
    const conv = c.createConvolver(); conv.buffer = ir;
    this.wet = c.createGain(); this.wet.gain.value = 0.22; this.wet.connect(conv); conv.connect(this.master);
    this.sfx.connect(this.wet);
    this.layers = { pad: bus(this.music), bass: bus(this.music), drum: bus(this.music), lead: bus(this.music) };
    this.layers.lead.connect(this.wet);
    effect(() => { const s = settings.value; this.master.gain.value = s.volume; this.sfx.gain.value = s.sfx; this.music.gain.value = s.music * 0.55; this.ui.gain.value = s.ui; });
    this.mix(0.1);
  }
  suspend(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }

  private burst(o: { f: number; q?: number; type?: BiquadFilterType; to?: number; dur: number; gain: number; attack?: number; pan?: number; out?: GainNode; at?: number }) {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), v = 0.94 + Math.random() * 0.12;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = v;
    const f = c.createBiquadFilter(); f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f * v, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to * v, t + o.dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.attack ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    const p = c.createStereoPanner(); p.pan.value = o.pan ?? 0;
    s.connect(f).connect(g).connect(p).connect(o.out ?? this.sfx);
    s.start(t, Math.random()); s.stop(t + o.dur + 0.02);
  }
  private tone(o: { f: number; to?: number; type?: OscillatorType; dur: number; gain: number; attack?: number; pan?: number; out?: GainNode; at?: number; detune?: number; fixed?: boolean }) {
    const c = this.ctx!, t = c.currentTime + (o.at ?? 0), v = o.fixed ? 1 : 0.94 + Math.random() * 0.12;
    const s = c.createOscillator(); s.type = o.type ?? 'sine'; s.frequency.setValueAtTime(o.f * v, t); s.detune.value = o.detune ?? 0;
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to * v, t + o.dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.attack ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    const p = c.createStereoPanner(); p.pan.value = o.pan ?? 0;
    s.connect(g).connect(p).connect(o.out ?? this.sfx);
    s.start(t); s.stop(t + o.dur + 0.02);
  }
  private metal(f: number, dur: number, gain: number, pan = 0) { for (const [m, k] of [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.9, 0.2]] as const) this.tone({ f: f * m, dur: dur / (0.6 + m * 0.4), gain: gain * k, type: 'triangle', pan }); }
  private say(text: string) { if (!settings.value.captions) return; caption.value = text; clearTimeout(this.captionTimer); this.captionTimer = window.setTimeout(() => { caption.value = ''; }, 1400); }

  click(kind: 'move' | 'ok' | 'back' | 'no' = 'move') {
    if (!this.ctx) return;
    if (kind === 'move') this.tone({ f: 660, dur: 0.05, gain: 0.06, type: 'triangle', out: this.ui });
    else if (kind === 'ok') { this.tone({ f: 520, dur: 0.09, gain: 0.11, type: 'triangle', out: this.ui }); this.tone({ f: 780, dur: 0.16, gain: 0.09, type: 'triangle', out: this.ui, at: 0.05 }); }
    else if (kind === 'back') this.tone({ f: 480, to: 300, dur: 0.12, gain: 0.09, type: 'triangle', out: this.ui });
    else this.tone({ f: 160, dur: 0.16, gain: 0.12, type: 'square', out: this.ui });
  }
  tick(k: number) { if (this.ctx) { this.burst({ f: 2600 - k * 900, q: 6, dur: 0.035, gain: 0.5, out: this.ui }); this.tone({ f: 900 - k * 250, dur: 0.03, gain: 0.08, type: 'square', out: this.ui }); } }
  /** Lá, Dó, Mi, Ré: o tema da Roda, mais cheio quanto mais raro o resultado. */
  reveal(rank: number) {
    if (!this.ctx) return;
    [440, 523.25, 659.25, 587.33].slice(0, 2 + Math.min(2, rank)).forEach((f, i) => { this.tone({ f, dur: 0.9, gain: 0.16, type: 'triangle', at: i * 0.12, out: this.ui, fixed: true }); if (rank >= 2) this.tone({ f: f * 2, dur: 1.2, gain: 0.07, at: i * 0.12, out: this.ui, fixed: true }); });
    if (rank >= 3) { this.tone({ f: 110, dur: 2, gain: 0.3, type: 'sawtooth', at: 0.4, attack: 0.05, out: this.ui, fixed: true }); this.burst({ f: 5000, to: 1200, dur: 1.4, gain: 0.25, at: 0.4, out: this.ui }); }
  }
  heart() { if (this.ctx) { this.tone({ f: 62, to: 40, dur: 0.14, gain: 0.5 }); this.tone({ f: 56, to: 38, dur: 0.16, gain: 0.35, at: 0.2 }); } }
  full() { if (this.ctx) { this.tone({ f: 784, dur: 0.3, gain: 0.08, type: 'triangle', fixed: true }); this.tone({ f: 1174, dur: 0.45, gain: 0.07, type: 'triangle', at: 0.08, fixed: true }); } }
  fall() { if (this.ctx) { this.burst({ f: 300, to: 2400, dur: 1.2, gain: 0.35, attack: 0.5 }); this.tone({ f: 70, to: 36, dur: 0.8, gain: 0.6, at: 1.1 }); } }
  snap() { if (this.ctx) { this.metal(320, 0.8, 0.3); this.burst({ f: 3000, dur: 0.12, gain: 0.8 }); } }
  cry() { if (this.ctx) for (let i = 0; i < 3; i++) this.tone({ f: 520, to: 430, type: 'sawtooth', dur: 0.4, gain: 0.05, at: i * 0.55, attack: 0.08 }); }

  /** Zona atual: muda as notas de base da música. */
  zone = '';
  handle(e: SimEvent, w: World, camYaw: number) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const p = w.player;
    const place = (pos: V3) => { const d = dist2d(pos, p.pos); return { pan: d < 1 ? 0 : clamp(-Math.sin(angleDiff(camYaw, yawTo(p.pos, pos))) * 0.7, -0.8, 0.8), k: clamp(1.15 - d / 18, 0.05, 1) }; };
    switch (e.t) {
      case 'swing': {
        const a = e.id === 0 ? p : w.enemies.find((x) => x.id === e.id);
        if (!a) break;
        const { pan, k } = place(a.pos), big = e.atk.kind !== 'light';
        if (e.atk.id === 'corrente') { for (let i = 0; i < 6; i++) this.metal(700 + i * 90, 0.12, 0.06 * k, pan); }
        if (e.atk.id === 'racha') { this.tone({ f: 80, to: 32, dur: 0.6, gain: 0.8 * k }); this.burst({ f: 400, to: 90, type: 'lowpass', dur: 0.5, gain: 0.9 * k, pan }); break; }
        this.burst({ f: big ? 500 : 900, to: big ? 1700 : 2600, q: 1.4, dur: big ? 0.24 : 0.15, attack: 0.04, gain: (big ? 0.4 : 0.26) * k, pan });
        break;
      }
      case 'hit': {
        const { pan, k } = place(e.pos);
        if (e.blocked) { this.metal(420, 0.35, 0.16 * k, pan); this.burst({ f: 1800, dur: 0.07, gain: 0.4 * k, pan }); break; }
        this.burst({ f: 2400, dur: 0.05, gain: 0.55 * k, pan });
        this.tone({ f: e.heavy || e.crit ? 130 : 190, to: 48, dur: e.heavy || e.crit ? 0.28 : 0.16, gain: (e.crit ? 0.9 : 0.6) * k, pan });
        this.burst({ f: 700, to: 200, type: 'lowpass', dur: 0.18, gain: 0.5 * k, pan });
        if (e.crit) { this.metal(880, 0.7, 0.2, pan); this.tone({ f: 60, to: 28, dur: 0.6, gain: 0.7 }); }
        if (e.to === 0 && p.hp > 0 && p.hp < w.stats.maxHp * 0.3) this.say('[coração acelerado]');
        break;
      }
      case 'parry': this.metal(1240, 0.9, 0.3); this.burst({ f: 5200, dur: 0.1, gain: 0.6 }); this.tone({ f: 95, to: 45, dur: 0.25, gain: 0.5 }); this.say('[aparo]'); break;
      case 'perfectDodge': this.burst({ f: 6000, to: 700, dur: 0.4, gain: 0.28 }); this.tone({ f: 1320, to: 660, dur: 0.4, gain: 0.12 }); this.say('[esquiva perfeita]'); break;
      case 'postureBreak': this.metal(560, 1.1, 0.35); this.tone({ f: 220, to: 55, dur: 0.5, gain: 0.5, type: 'sawtooth' }); this.say('[postura quebrada]'); break;
      case 'guardBreak': this.metal(240, 0.7, 0.35); this.tone({ f: 150, to: 40, dur: 0.5, gain: 0.5, type: 'square' }); this.say('[guarda quebrada]'); break;
      case 'telegraph': {
        const a = w.enemies.find((x) => x.id === e.id);
        if (!a) break;
        const { pan, k } = place(a.pos);
        if (e.kind === 'unblockable') { this.tone({ f: 58, dur: 0.7, gain: 0.55 * k, type: 'sawtooth', pan }); this.tone({ f: 87, dur: 0.7, gain: 0.3 * k, type: 'square', pan }); this.say('[aviso grave: esquive]'); }
        else if (e.kind === 'heavy') this.tone({ f: 170, to: 120, dur: 0.3, gain: 0.16 * k, type: 'sawtooth', pan });
        else this.tone({ f: 1500, dur: 0.08, gain: 0.07 * k, type: 'triangle', pan });
        break;
      }
      case 'shoot': { const { pan, k } = place(e.pos); if (e.look === 'bolt' || e.look === 'knife') { this.burst({ f: 1600, dur: 0.09, gain: 0.5 * k, pan }); this.tone({ f: 300, to: 120, dur: 0.1, gain: 0.25 * k, type: 'square', pan }); } else { this.tone({ f: 420, to: 1100, dur: 0.18, gain: 0.16 * k, type: 'sawtooth', pan }); this.burst({ f: 3200, to: 900, dur: 0.25, gain: 0.2 * k, pan }); } break; }
      case 'dodge': this.burst({ f: 500, to: 1300, dur: 0.22, attack: 0.05, gain: 0.26 }); break;
      case 'step': this.burst({ f: 260, type: 'lowpass', dur: 0.07, gain: 0.22 }); break;
      case 'skill': this.tone({ f: 220, to: 660, dur: 0.35, gain: 0.16, type: 'sawtooth' }); this.tone({ f: 440, to: 880, dur: 0.4, gain: 0.1 }); break;
      case 'charged': this.tone({ f: 990, dur: 0.2, gain: 0.16, type: 'triangle' }); break;
      case 'effect': this.tone({ f: 110, to: 50, dur: 0.4, gain: 0.4 }); this.burst({ f: 900, to: 240, dur: 0.4, gain: 0.3 }); break;
      case 'flask': [523, 659, 784].forEach((f, i) => this.tone({ f, dur: 0.35, gain: 0.1, at: i * 0.06, fixed: true })); break;
      case 'noEnergy': case 'nothing': this.tone({ f: 150, dur: 0.12, gain: 0.14, type: 'square' }); break;
      case 'loot': [659, 880].forEach((f, i) => this.tone({ f, dur: 0.5, gain: 0.12, type: 'triangle', at: i * 0.1, fixed: true })); break;
      case 'threads': this.burst({ f: 5200, q: 8, dur: 0.3, gain: 0.1 }); break;
      case 'break': this.burst({ f: 500, to: 160, type: 'lowpass', dur: 0.3, gain: 0.9 }); this.burst({ f: 1900, dur: 0.12, gain: 0.4 }); break;
      case 'opened': for (let i = 0; i < 6; i++) this.burst({ f: 700, q: 3, dur: 0.1, gain: 0.4, at: i * 0.13 }); this.metal(180, 0.9, 0.2); break;
      case 'wake': { const { pan, k } = place(e.pos); for (let i = 0; i < 7; i++) this.burst({ f: 1300 + Math.random() * 900, q: 5, dur: 0.05, gain: 0.35 * k, pan, at: i * 0.09 }); this.say('[ossos se mexendo]'); break; }
      case 'bones': { const { pan, k } = place(e.pos); for (let i = 0; i < 9; i++) this.burst({ f: 900 + Math.random() * 1400, q: 6, dur: 0.05, gain: 0.45 * k, pan, at: i * 0.045 }); break; }
      case 'rise': { const { pan, k } = place(e.pos); for (let i = 0; i < 8; i++) this.burst({ f: 1200 + i * 130, q: 6, dur: 0.05, gain: 0.35 * k, pan, at: i * 0.07 }); this.tone({ f: 146, to: 220, dur: 0.6, gain: 0.12 * k, type: 'triangle', pan }); this.say('[ossos se juntando]'); break; }
      case 'bless': this.tone({ f: 587, dur: 0.8, gain: 0.07, type: 'triangle', fixed: true }); this.tone({ f: 880, dur: 0.9, gain: 0.05, type: 'triangle', at: 0.1, fixed: true }); break;
      case 'wheelLost': this.metal(300, 1.2, 0.35); for (let i = 0; i < 10; i++) this.burst({ f: 1000 + Math.random() * 1500, q: 5, dur: 0.06, gain: 0.5, at: 0.1 + i * 0.05 }); this.say('[uma roda se parte]'); break;
      case 'elite': this.reveal(2); break;
      case 'trap': { const { pan, k } = place(e.pos); this.metal(900, 0.25, 0.14 * k, pan); this.burst({ f: 3200, dur: 0.06, gain: 0.35 * k, pan }); break; }
      case 'zoneHit': {
        const { pan, k } = place(e.pos);
        if (e.look === 'jardim') { this.tone({ f: 1760, to: 1180, dur: 0.3, gain: 0.07 * k, type: 'triangle', pan }); break; }
        if (e.look === 'nevoa') { this.burst({ f: 900, to: 500, dur: 0.5, gain: 0.12 * k, pan }); break; }
        if (e.look === 'espadas') { this.metal(1100, 0.3, 0.16 * k, pan); this.burst({ f: 2600, dur: 0.08, gain: 0.4 * k, pan }); break; }
        this.tone({ f: e.last ? 90 : 140, to: 34, dur: e.last ? 0.8 : 0.35, gain: (e.last ? 0.9 : 0.4) * k, pan }); this.burst({ f: e.last ? 600 : 900, to: 120, type: 'lowpass', dur: e.last ? 0.7 : 0.3, gain: 0.7 * k, pan }); break;
      }
      case 'status': this.burst({ f: 1200, to: 3000, dur: 0.5, gain: 0.35 }); break;
      case 'secondChance': this.reveal(4); break;
      case 'rest': [440, 523.25, 659.25, 587.33].forEach((f, i) => this.tone({ f: f / 2, dur: 1.6, gain: 0.14, type: 'triangle', at: i * 0.22, attack: 0.04, fixed: true })); break;
      case 'playerDead': this.tone({ f: 196, to: 49, dur: 1.8, gain: 0.5, type: 'sawtooth' }); this.metal(130, 2, 0.25); break;
      case 'boss': if (e.phase === 'down') { [220, 261.6, 329.6, 293.7, 440].forEach((f, i) => this.tone({ f, dur: 2.4, gain: 0.2, type: 'triangle', at: i * 0.2, fixed: true })); } else { this.tone({ f: 55, dur: 2, gain: 0.6, type: 'sawtooth' }); this.metal(110, 1.8, 0.3); this.burst({ f: 200, type: 'lowpass', dur: 1, gain: 0.8, attack: 0.1 }); } break;
      default: break;
    }
  }

  // --- Música em camadas ---
  setMood(m: Mood) { if (m !== this.mood) { this.mood = m; this.mix(m === 'boss' ? 0.4 : 1.6); } }
  private mix(time: number) {
    if (!this.layers || !this.ctx) return;
    const table: Record<Mood, [number, number, number, number]> = { none: [0, 0, 0, 0], title: [0.8, 0.3, 0, 0.8], explore: [0.8, 0.12, 0, 0.32], refuge: [0.7, 0.3, 0, 0.9], combat: [0.6, 0.7, 0.55, 0.1], boss: [0.8, 1, 1, 0.55] };
    const t = this.ctx.currentTime;
    (['pad', 'bass', 'drum', 'lead'] as const).forEach((k, i) => this.layers![k].gain.setTargetAtTime(table[this.mood][i]!, t, time / 3));
  }
  /** Agenda as notas com um pouco de folga; chamado a cada quadro. */
  update() {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !this.layers || this.mood === 'none') return;
    const bpm = this.mood === 'boss' ? 132 : this.mood === 'combat' ? 112 : 66, len = 60 / bpm / 2;
    if (this.nextBeat < c.currentTime - 0.3) this.nextBeat = c.currentTime + 0.05;
    while (this.nextBeat < c.currentTime + 0.15) { this.note(this.nextBeat - c.currentTime, this.beat++, len); this.nextBeat += len; }
  }
  private note(at: number, b: number, len: number) {
    const L = this.layers!, bar = Math.floor(b / 16), s = b % 16;
    const roots = this.mood === 'refuge' ? [110, 130.8, 146.8, 98] : this.zone === 'ossuario' ? [98, 98, 103.8, 73.4] : [110, 110, 87.3, 98], root = roots[Math.floor(bar / 1) % 4]!;
    if (s === 0) for (const [m, g] of [[1, 0.13], [1.5, 0.08], [this.mood === 'refuge' ? 2.52 : 2.378, 0.05]] as const) for (const d of [-7, 6]) this.tone({ f: root * m, dur: len * 17, gain: g, type: 'sawtooth', attack: len * 5, detune: d, out: this.lowpass(L.pad), at, fixed: true });
    const fight = this.mood === 'boss' || this.mood === 'combat';
    if (fight ? [0, 3, 6, 8, 11, 14].includes(s) : s === 0 || s === 10) this.tone({ f: root / 2 * (s === 14 ? 1.189 : 1), dur: len * (fight ? 1.6 : 6), gain: 0.32, type: fight ? 'sawtooth' : 'sine', out: this.lowpass(L.bass), at, fixed: true });
    if (fight) {
      if (s % 4 === 0) { this.tone({ f: 130, to: 42, dur: 0.24, gain: 0.7, out: L.drum, at, fixed: true }); }
      if (s === 4 || s === 12) this.burst({ f: 1500, dur: 0.16, gain: 0.35, out: L.drum, at });
      if (s % 2 === 1) this.burst({ f: 7000, q: 2, dur: 0.04, gain: 0.12, out: L.drum, at });
      if (this.mood === 'boss' && s >= 13) this.tone({ f: 95, to: 60, dur: 0.16, gain: 0.45, out: L.drum, at, fixed: true });
    }
    const theme = [440, 523.25, 659.25, 587.33], slot = fight ? { 0: 0, 4: 1, 6: 2, 10: 3 }[s] : { 0: 0, 4: 1, 8: 2, 12: 3 }[s];
    if (slot !== undefined && (fight ? bar % 2 === 0 : bar % 4 < 2)) { const f = theme[slot]! * (bar % 8 >= 4 ? 0.749 : 1); this.tone({ f, dur: len * 5, gain: 0.12, type: 'triangle', attack: 0.02, out: L.lead, at, fixed: true }); this.tone({ f: f * 2, dur: len * 3, gain: 0.03, out: L.lead, at, fixed: true }); }
  }
  private filters = new Map<GainNode, BiquadFilterNode>();
  private lowpass(out: GainNode): GainNode {
    let f = this.filters.get(out);
    if (!f) { f = this.ctx!.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.connect(out); this.filters.set(out, f); }
    return f as unknown as GainNode;
  }
}
export const audio = new GameAudio();
