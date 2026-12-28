import { useEffect, useState } from 'preact/hooks';
import { audio } from '../audio/audio';
import { ATTRS, CLASSES } from '../data/classes';
import { GUIDE } from '../data/guide';
import { ARMORS, CONSUMABLES, KEYS, MEMORIES, RINGS } from '../data/items';
import { pathOf, titleOf } from '../data/evolution';
import { SKILLS } from '../data/skills';
import type { Attr } from '../data/types';
import { FAMILIES, WEAPONS } from '../data/weapons';
import { GIFTS, RANK_COLORS, RANK_NAMES, RANKS } from '../data/wheel';
import { game, ROCAS } from '../game/game';
import { device, glyph, keyName, padButton } from '../input/input';
import { DEFAULT_KEYS, DEFAULT_PAD, type Settings, settings, setSetting } from '../platform/settings';
import { nextStep, placeSkill } from '../sim/evolve';
import { availableSkills, computeStats, levelCost, MAX_LEVEL, stageOf, type Stats } from '../sim/rules';
import type { Save } from '../sim/save';
import { objective, recap } from '../sim/story';
import { arrived } from '../render/assets';
import { makeHero, wornBy } from '../render/character';
import { Evolution } from './evolve';
import { focusLayer } from './focus';
import { Icon } from './icons';
import { Mannequin } from './mannequin';
import { advance, answer, ask, close, dialog, open, rev, textBox, toast, touched } from './state';
import { Button, num, Tabs, time, Window } from './widgets';

const statRows = (s: Stats): [string, number][] => [['Vida', s.maxHp], ['Fôlego', s.maxSt], [s.energyKind === 'aura' ? 'Aura' : 'Mana', s.maxEn], ['Ataque', s.attack], ['Defesa', s.def]];
export const canFullscreen = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
export const toggleFullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {}); };

export function Pause() {
  if (game.isLab) return (
    <div class="layer" data-layer>
      <Window title="Pausa · Laboratório" onClose={() => close('pause')}>
        <div class="menu">
          <Button first kind="main" onClick={() => close('pause')}>Continuar</Button>
          <Button onClick={() => open('lab')}>Configurar laboratório</Button>
          <Button onClick={() => { game.resetLab(); close('pause'); touched(); }}>Reiniciar teste</Button>
          <Button onClick={() => { game.restoreLab(); close('pause'); touched(); }}>Repor vida e recursos</Button>
          <Button onClick={() => open('character')}>Personagem</Button>
          <Button onClick={() => open('options')}>Opções</Button>
          {canFullscreen() && <Button onClick={toggleFullscreen}>Tela cheia</Button>}
          <Button kind="quiet" onClick={() => ask('Encerrar este teste e voltar ao título? A campanha não será alterada.', 'Sair do laboratório', () => game.quit())}>Sair para o título</Button>
        </div>
        <ControlsHelp />
      </Window>
    </div>
  );
  const s = game.save!;
  return (
    <div class="layer" data-layer>
      <Window title="Pausa" onClose={() => close('pause')}>
        <p class="goal"><b>Objetivo</b>{objective(s)}</p>
        <div class="menu">
          <Button first kind="main" onClick={() => close('pause')}>Continuar</Button>
          <Button onClick={() => open('character')}>Personagem</Button>
          <Button onClick={() => open('guide')}>Guia e história</Button>
          <Button onClick={() => open('options')}>Opções</Button>
          {canFullscreen() && <Button onClick={toggleFullscreen}>Tela cheia</Button>}
          <Button onClick={() => { textBox.value = { title: 'Copiar o save', value: JSON.stringify(s) }; open('text'); }}>Copiar o save</Button>
          <Button kind="quiet" onClick={() => ask(`Voltar ao título? Seu progresso está salvo. ${s.world.lit.length ? 'Você recomeça na última Roca em que descansou.' : 'Você ainda não acendeu uma Roca, então recomeça no início do Poço.'}`, 'Voltar ao título', () => game.quit())}>Sair para o título</Button>
        </div>
        <ControlsHelp />
      </Window>
    </div>
  );
}
function ControlsHelp() {
  if (device.value === 'touch') return <p class="small">Toque no retrato para abrir o menu da personagem. O lado esquerdo da tela anda. Empurre além do anel para correr. O lado direito gira a câmera; com a mira travada, arraste para trocar de alvo. Toque no ataque para o golpe leve e segure para o pesado.</p>;
  const rows: [string, string][] = [['Ataque leve', 'light'], ['Pesado (segure para carregar)', 'heavy'], ['Defender (no instante do golpe, apara)', 'guard'], ['Esquivar (segure para correr)', 'dodge'], ['Travar mira', 'lock'], ['Cantil', 'flask'], ['Faca', 'item'], ['Interagir', 'interact'], ['Técnicas', 'skill1'], ['Personagem', 'menu']];
  return <dl class="keys">{rows.map(([n, a]) => <div key={a}><dt>{n}</dt><dd><kbd>{glyph(a)}</kbd></dd></div>)}</dl>;
}

const CHAR_TABS = [['atributos', 'Atributos'], ['equipamento', 'Equipamento'], ['tecnicas', 'Técnicas'], ['dons', 'Dons'], ['bolsa', 'Bolsa']] as const;
export function CharacterMenu() {
  const [tab, setTab] = useState<(typeof CHAR_TABS)[number][0]>('atributos');
  void rev.value;
  const s = game.save!;
  if (!s.hero.classId) return null;
  const c = CLASSES[s.hero.classId], st = game.world!.stats;
  return (
    <div class={`layer ${tab === 'equipamento' ? 'solid' : ''}`} data-layer data-screen="character">
      <Window wide title={s.hero.name} onClose={() => close('character')} aside={<span class="count" style={{ color: c.color }}>{titleOf(s.hero.classId, c.name, s.hero.stages[s.hero.classId])}, nível {s.hero.level}</span>}>
        <Tabs items={CHAR_TABS} value={tab} set={setTab} />
        {tab === 'atributos' && <div class="cols">
          <dl class="stats">{ATTRS.map((a) => <div key={a.id}><dt>{a.name}<small>{a.text}</small></dt><dd>{s.hero.attrs[a.id]}</dd></div>)}</dl>
          <div><dl class="stats">{statRows(st).map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{num(v)}</dd></div>)}</dl><p class="note"><b>{c.passive.name}</b> {c.passive.text}</p>{grown(s).map((p) => <p class="note" key={p.name}><b>{p.name}</b> {p.text}</p>)}<p class="small">{game.isLab ? 'Estágio ajustável na configuração do laboratório.' : 'Para subir de nível, descanse em uma Roca.'}</p></div>
        </div>}
        {tab === 'equipamento' && <Equipment />}
        {tab === 'tecnicas' && <Skills />}
        {tab === 'dons' && <Gifts />}
        {tab === 'bolsa' && <Bag />}
      </Window>
    </div>
  );
}
function Item(p: { on: boolean; name: string; meta?: string; text: string; color?: string; act: () => void; first?: boolean }) {
  return <button type="button" class={`item ${p.on ? 'on' : ''}`} aria-pressed={p.on} data-first={p.first || undefined} style={{ '--c': p.color ?? '#F3EBDD' }} onClick={() => { audio.click('ok'); p.act(); }}><b>{p.name}</b>{p.meta && <i>{p.meta}</i>}<span>{p.text}</span>{p.on && <em>Em uso</em>}</button>;
}
/** Equipamento e Dom não trocam no meio da luta. */
const fighting = () => { if (game.isLab) return false; const w = game.world!; if (!w.bossActive && !w.inCombat()) return false; audio.click('no'); toast('Agora não', { text: 'Termine a luta para trocar de equipamento ou de Dom.' }); return true; };
function Equipment() {
  const s = game.save!, cls = CLASSES[s.hero.classId!];
  const attack = (id: string) => computeStats({ ...s, equipped: { ...s.equipped, weapon: id } }).attack;
  return (
    <div class="wear">
    <Mannequin make={() => makeHero(wornBy(s), WEAPONS[s.equipped.weapon]?.family ?? null, s.hero.look)} on={`${s.equipped.weapon}|${s.equipped.armor}|${arrived.value}`} />
    <div class="list">
      <h3>Armas</h3>
      {s.items.weapons.map((w) => { const d = WEAPONS[w.id]!; return <Item key={w.id} on={s.equipped.weapon === w.id} name={d.name + (w.plus ? ` +${w.plus}` : '')} meta={`${FAMILIES[d.family].name} · Ataque ${num(attack(w.id))}${cls.favored.includes(d.family) ? ' · combina com a sua classe: +10% de dano' : ''}`} text={d.text} act={() => { if (fighting()) return; s.equipped.weapon = w.id; game.changed(true); }} />; })}
      <h3>Carretéis, até dois em uso</h3>
      {s.items.rings.length === 0 && <p class="small">Nenhum ainda.</p>}
      {s.items.rings.map((id) => { const r = RINGS[id]!, on = s.equipped.rings.includes(id); return <Item key={id} on={on} name={r.name} text={r.text} color={r.color} act={() => { if (fighting()) return; const at = s.equipped.rings.indexOf(id); if (at >= 0) s.equipped.rings[at] = null; else { const free = s.equipped.rings.indexOf(null); s.equipped.rings[free < 0 ? 0 : free] = id; } game.changed(); }} />; })}
      <h3>Roupa</h3>
      {s.items.armors.map((id) => <Item key={id} on={s.equipped.armor === id} name={ARMORS[id]!.name} meta={`Defesa ${ARMORS[id]!.defense}`} text={ARMORS[id]!.text} act={() => { if (fighting()) return; s.equipped.armor = id; game.changed(true); }} />)}
    </div>
    </div>
  );
}
/** Passivas ganhas com a evolução. */
const grown = (s: Save) => { const { stage, branch } = stageOf(s); if (stage < 2) return []; const p = pathOf(s.hero.classId!, branch); return stage < 3 ? [p.second.passive] : [p.second.passive, p.third.passive]; };
function Skills() {
  const s = game.save!, [from, setFrom] = useState(-1);
  const spare = availableSkills(s).filter((id) => SKILLS[id] && !s.hero.skills.includes(id));
  const pick = (i: number) => {
    if (from < 0) { setFrom(i); return; }
    const k = s.hero.skills; [k[from], k[i]] = [k[i]!, k[from]!];
    setFrom(-1); game.changed();
  };
  return (
    <div class="list">
      <p class="small">{from < 0 ? 'Toque em uma técnica para trocar o botão dela.' : 'Agora escolha com qual ela troca de lugar.'}</p>
      {s.hero.skills.map((id, i) => { const k = id ? SKILLS[id]! : null; return (
        <button type="button" key={i} class={`item tech ${from === i ? 'on' : ''}`} onClick={() => { audio.click('ok'); pick(i); }}><kbd>{device.value === 'touch' ? i + 1 : glyph(`skill${i + 1}`)}</kbd>{k ? <><Icon id={id!} size={28} /><b>{k.name}</b><i>{k.energy} de energia{k.cooldown ? ` · recarga ${k.cooldown / 1000} s` : ''}</i><span>{k.text}</span></> : <span>Espaço vazio</span>}</button>); })}
      {spare.length > 0 && <h3>Sem botão</h3>}
      {spare.map((id) => { const k = SKILLS[id]!; return <button type="button" key={id} class="item tech" onClick={() => { const free = from >= 0 ? from : s.hero.skills.indexOf(null); if (free < 0) { audio.click('no'); return; } audio.click('ok'); placeSkill(s, free, id); setFrom(-1); game.changed(); }}><kbd>{from >= 0 || s.hero.skills.includes(null) ? '+' : '–'}</kbd><Icon id={id} size={28} /><b>{k.name}</b><i>{k.energy} de energia{k.cooldown ? ` · recarga ${k.cooldown / 1000} s` : ''}</i><span>{k.text}</span></button>; })}
    </div>
  );
}
function Gifts() {
  const s = game.save!;
  const owned = Object.keys(s.gifts).map((id) => GIFTS[id]!).sort((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank));
  return <div class="list"><p class="small">Dons são poderes extras, e só um fica ativo por vez. Você tem {owned.length} de {Object.keys(GIFTS).length}.</p>{owned.map((g) => <Item key={g.id} on={s.hero.gift === g.id} name={g.name + (s.gifts[g.id] ? ` +${s.gifts[g.id]}` : '')} meta={`${RANK_NAMES[g.rank]} · ${g.type}`} color={RANK_COLORS[g.rank]} text={g.text} act={() => { if (fighting()) return; s.hero.gift = g.id; game.changed(); }} />)}</div>;
}
function Bag() {
  const s = game.save!;
  const Row = (p: { n: string; t: string; k?: string }) => <div class="item flat" tabIndex={0}><b>{p.n}</b>{p.k && <i>{p.k}</i>}<span>{p.t}</span></div>;
  return (
    <div class="list">
      <Row n="Cantil de Seiva" k={`${game.world!.player.flasks} de ${game.world!.stats.flaskMax}`} t="Cura 40% da vida. Enche quando você descansa em uma Roca." />
      {s.tickets > 0 && <Row n="Ficha do Destino" k={`×${s.tickets}`} t="Vale um giro na Roda da Nona Zita, no Patamar." />}
      {Object.entries(s.items.consumables).filter(([, n]) => n > 0).map(([id, n]) => <Row key={id} n={CONSUMABLES[id]!.name} k={`×${n}`} t={CONSUMABLES[id]!.text} />)}
      {s.items.keys.map((id) => <Row key={id} n={KEYS[id]!.name} k="item-chave" t={KEYS[id]!.text} />)}
      <h3>Lembranças</h3>
      {s.world.memories.length === 0 && <p class="small">Objetos da sua primeira vida. Você ainda não achou nenhum.</p>}
      {s.world.memories.map((id) => <Row key={id} n={MEMORIES[id]!.name} t={MEMORIES[id]!.text} />)}
    </div>
  );
}

const ROCA_TABS = [['nivel', 'Subir de nível'], ['evoluir', 'Evoluir'], ['viajar', 'Viajar'], ['ajuste', 'Dificuldade']] as const;
export function Roca() {
  const [tab, setTab] = useState<(typeof ROCA_TABS)[number][0]>('nivel');
  const [add, setAdd] = useState<Partial<Record<Attr, number>>>({});
  void rev.value;
  const s = game.save!, here = s.world.checkpoint!;
  const n = Object.values(add).reduce((a, b) => a + b, 0);
  let cost = 0; for (let i = 0; i < n; i++) cost += levelCost(s.hero.level + i);
  const nextCost = levelCost(s.hero.level + n);
  const attrs = Object.fromEntries(ATTRS.map((a) => [a.id, s.hero.attrs[a.id] + (add[a.id] ?? 0)])) as Record<Attr, number>;
  const now = statRows(game.world!.stats), then = statRows(computeStats(s, attrs, s.hero.level + n));
  const bump = (a: Attr, d: number) => { if (d > 0 && (cost + nextCost > s.hero.threads || s.hero.level + n >= MAX_LEVEL)) { audio.click('no'); return; } setAdd({ ...add, [a]: Math.max(0, (add[a] ?? 0) + d) }); audio.click(); };
  const leave = () => { const p = game.world!.player; if (p.act?.type === 'rest') p.act = null; close('roca'); };
  return (
    <div class="layer side" data-layer>
      <Window wide title={ROCAS[here]!.label.split(',')[0]!} onClose={leave} aside={<span class="count">{num(s.hero.threads - cost)} Fios</span>}>
        <Tabs items={ROCA_TABS.map(([id, name]) => [id, id === 'evoluir' && nextStep(s)?.ready ? 'Evoluir ✦' : name] as const)} value={tab} set={setTab} />
        {tab === 'nivel' && <>
          <div class="cols">
            <div class="attrs">{ATTRS.map((a, i) => <div key={a.id}><span>{a.name}<small>{a.text}</small></span><button type="button" aria-label={`Tirar 1 de ${a.name}`} disabled={!add[a.id]} onClick={() => bump(a.id, -1)}>−</button><b class={add[a.id] ? 'up' : ''}>{attrs[a.id]}</b><button type="button" data-first={i === 0 || undefined} aria-label={`Pôr 1 em ${a.name}`} onClick={() => bump(a.id, 1)}>+</button></div>)}</div>
            <dl class="stats">{now.map(([k, v], i) => <div key={k}><dt>{k}</dt><dd>{num(v)}{Math.round(then[i]![1]) !== Math.round(v) && <span class="up"> {num(then[i]![1])}</span>}</dd></div>)}</dl>
          </div>
          <div class="row"><Button kind="main" disabled={!n} onClick={() => { s.hero.threads -= cost; s.hero.level += n; s.hero.attrs = attrs; setAdd({}); game.changed(); const p = game.world!.player; p.hp = game.world!.stats.maxHp; audio.reveal(1); }}>{n ? `Subir para o nível ${s.hero.level + n} (${num(cost)} Fios)` : `Próximo nível: ${num(nextCost)} Fios`}</Button><Button onClick={leave}>Levantar</Button></div>
          <p class="small">{CLASSES[s.hero.classId!].name}: {FAMILIES[WEAPONS[s.equipped.weapon]!.family].name} causa mais dano com {FAMILIES[WEAPONS[s.equipped.weapon]!.family].attr.map((a) => ATTRS.find((x) => x.id === a)!.name).join(' ou ')}.</p>
        </>}
        {tab === 'evoluir' && <Evolution />}
        {tab === 'viajar' && <div class="menu">{s.world.lit.filter((id) => ROCAS[id]).map((id) => <Button key={id} disabled={id === here} onClick={() => game.travel(id)}>{ROCAS[id]!.label}{id === here ? ' (você está aqui)' : ''}</Button>)}{s.world.lit.length < 2 && <p class="small">Acenda outras Rocas para viajar entre elas.</p>}</div>}
        {tab === 'ajuste' && <div class="list">
          <Item on={s.difficulty === 'descartado'} name="Descartado" text="O desafio normal do jogo. Você vai morrer bastante." act={() => { s.difficulty = 'descartado'; game.changed(); }} />
          <Item on={s.difficulty === 'jornada'} name="Jornada" text="Você recebe 30% menos dano, e aparar e esquivar ficam mais fáceis." act={() => { s.difficulty = 'jornada'; game.changed(); }} />
        </div>}
      </Window>
    </div>
  );
}

const KEY_LABELS: Record<string, string> = { up: 'Andar para a frente', down: 'Andar para trás', left: 'Andar para a esquerda', right: 'Andar para a direita', light: 'Ataque leve', heavy: 'Ataque pesado', guard: 'Guarda', dodge: 'Esquiva e corrida', lock: 'Travar mira', skill1: 'Técnica 1', skill2: 'Técnica 2', skill3: 'Técnica 3', skill4: 'Técnica 4', flask: 'Cantil', interact: 'Interagir', item: 'Faca', menu: 'Personagem', pause: 'Pausar' };
const OPT_TABS = [['som', 'Som e imagem'], ['controle', 'Controles'], ['conforto', 'Conforto'], ['toque', 'Toque'], ['botoes', 'Botões']] as const;
type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
const Range = ({ k, name, min = 0, max = 1, step = 0.05, pct = true }: { k: NumKey; name: string; min?: number; max?: number; step?: number; pct?: boolean }) => { const v = settings.value[k]; return <label class="opt"><span>{name}</span><input type="range" min={min} max={max} step={step} value={v} onInput={(e) => setSetting(k, Number(e.currentTarget.value))} /><output>{pct ? `${Math.round(v * 100)}%` : v}</output></label>; };
const Toggle = ({ k, name }: { k: BoolKey; name: string }) => <button type="button" class="opt" role="switch" aria-checked={settings.value[k]} onClick={() => { audio.click('ok'); setSetting(k, !settings.value[k]); }}><span>{name}</span><i class="sw" /></button>;
export function Options() {
  const [tab, setTab] = useState<(typeof OPT_TABS)[number][0]>('som');
  const [wait, setWait] = useState<string | null>(null);
  const s = settings.value;
  const remap = (kind: 'keys' | 'pad', a: string) => {
    setWait(`${kind}:${a}`);
    game.input.capture = (code) => {
      setWait(null);
      if (code === 'Escape' || (kind === 'keys') !== (typeof code === 'string')) { audio.click('no'); return; }
      const map = { ...s[kind] } as Record<string, string | number>;
      // Se o botão já tinha dono, os dois trocam de lugar.
      const other = Object.keys(map).find((k) => map[k] === code && k !== a);
      if (other) map[other] = map[a]!;
      map[a] = code;
      setSetting(kind, map as never); audio.click('ok');
    };
  };
  return (
    <div class="layer" data-layer>
      <Window wide title="Opções" onClose={() => { game.input.capture = null; close('options'); }}>
        <Tabs items={OPT_TABS} value={tab} set={setTab} />
        {tab === 'som' && <div class="opts"><Range k="volume" name="Volume geral" /><Range k="music" name="Música" /><Range k="sfx" name="Efeitos" /><Range k="ui" name="Interface" /><Toggle k="captions" name="Legendas para sons importantes" />
          <div class="opt"><span>Qualidade da imagem</span><div class="seg">{(['auto', 'baixa', 'média', 'alta'] as const).map((q) => <button type="button" key={q} aria-pressed={s.quality === q} onClick={() => setSetting('quality', q)}>{q}</button>)}</div></div>
          <div class="opt"><span>Visual do jogo</span><div class="seg">{(['manhwa', 'suave', 'antigo'] as const).map((v) => <button type="button" key={v} aria-pressed={s.visual === v} onClick={() => setSetting('visual', v)}>{v}</button>)}</div></div><Toggle k="coverFace" name="Mostrar capuz, elmo e máscara" /></div>}
        {tab === 'controle' && <div class="opts"><Range k="mouse" name="Sensibilidade do mouse" min={0.2} max={3} step={0.1} /><Range k="stick" name="Sensibilidade do analógico" min={0.3} max={2.5} step={0.1} /><Range k="touch" name="Sensibilidade da câmera no toque" min={0.3} max={2.5} step={0.1} /><Toggle k="invertY" name="Inverter câmera na vertical" /><Toggle k="guardToggle" name="Guarda liga e desliga, sem segurar" /></div>}
        {tab === 'conforto' && <div class="opts"><Range k="shake" name="Tremor da câmera" /><Toggle k="reduceFlash" name="Reduzir clarões" /><Toggle k="reduceMotion" name="Reduzir animações dos menus" /><Toggle k="numbers" name="Mostrar números de dano" /><Range k="textScale" name="Tamanho do texto" min={0.9} max={1.4} step={0.1} /></div>}
        {tab === 'toque' && <div class="opts"><Range k="touchScale" name="Tamanho dos botões" min={0.8} max={1.4} step={0.05} /><Range k="touchOpacity" name="Opacidade dos botões" min={0.3} max={1} /><Range k="touchLift" name="Subir os botões" min={0} max={80} step={5} pct={false} /><Toggle k="assist" name="Ajuda de mira no toque" /><div class="row"><Button onClick={() => open('arrange')}>Mudar os botões de lugar</Button></div></div>}
        {tab === 'botoes' && <div class="binds"><p class="small">Escolha um comando e aperte o botão novo. Técnicas no controle: segure {padButton(6)} e use os quatro botões da direita.</p>
          {Object.keys(DEFAULT_KEYS).map((a) => <div key={a}><span>{KEY_LABELS[a]}</span><button type="button" onClick={() => remap('keys', a)}>{wait === `keys:${a}` ? 'Aperte…' : keyName(s.keys[a]!)}</button>{a in DEFAULT_PAD ? <button type="button" onClick={() => remap('pad', a)}>{wait === `pad:${a}` ? 'Aperte…' : padButton(s.pad[a]!)}</button> : <i />}</div>)}
          <Button kind="quiet" onClick={() => { setSetting('keys', DEFAULT_KEYS); setSetting('pad', DEFAULT_PAD); }}>Restaurar padrão</Button></div>}
      </Window>
    </div>
  );
}

export function Dialog() {
  const d = dialog.value;
  // Cada fala troca os botões: o foco vai para o novo, senão o controle e o teclado ficam sem ter onde confirmar.
  useEffect(() => { requestAnimationFrame(focusLayer); }, [d?.lines[0]]);
  if (!d) return null;
  const l = d.lines[0]!, list = l.choices;
  const next = () => { if (list) return; audio.click(); advance(); };
  const bubble = <>{l.who && <b>{l.who}</b>}<span key={l.text}>{l.text}</span></>;
  return (
    <div class="layer clear" data-layer onClick={next}>
      <div class="talk">
        {list ? <div class="speech">{bubble}</div>
          : <button type="button" key={l.text} class={`speech ${l.who ? '' : 'system'}`} data-first data-back onClick={(e) => { e.stopPropagation(); next(); }}>{bubble}<i aria-hidden="true">▸</i></button>}
        {list && <div class="answers">{list.map((c, i) => <button type="button" key={c.say} data-first={i === 0 || undefined} data-back={i === list.length - 1 || undefined} onClick={() => { audio.click('ok'); answer(c); }}>{c.say}</button>)}</div>}
      </div>
    </div>
  );
}
/** Guia: o objetivo, a história até aqui e o que cada palavra do jogo quer dizer. */
export function Guide() {
  const s = game.save!, [tab, setTab] = useState(0);
  return (
    <div class="layer" data-layer data-screen="guide">
      <Window wide title="Guia" onClose={() => close('guide')}>
        <Tabs items={[['0', 'História'], ...GUIDE.map((g, i) => [String(i + 1), g.title] as const)]} value={String(tab)} set={(t) => setTab(Number(t))} />
        {tab === 0 ? <div class="tale"><p class="goal"><b>Objetivo</b>{objective(s)}</p>{recap(s).map((t) => <p key={t}>{t}</p>)}</div>
          : <dl class="words-of" key={tab}>{GUIDE[tab - 1]!.items.map(([n, t]) => <div key={n} tabIndex={0}><dt>{n}</dt><dd>{t}</dd></div>)}</dl>}
      </Window>
    </div>
  );
}
export function Confirm({ c }: { c: { text: string; yes: string; no?: string; act: () => void } }) {
  return (
    <div class="layer" data-layer>
      <Window class="small-win"><p class="lead">{c.text}</p><div class="row"><Button back first onClick={() => close('confirm')}>{c.no ?? 'Voltar'}</Button><Button kind="main" onClick={() => { close('confirm'); c.act(); }}>{c.yes}</Button></div></Window>
    </div>
  );
}
export function TextBox({ b }: { b: { title: string; value: string; load?: (v: string) => Promise<string | null> } }) {
  const [v, setV] = useState(b.value), [err, setErr] = useState('');
  const shutBox = () => { textBox.value = null; close('text'); };
  const copy = async () => { try { await navigator.clipboard.writeText(v); toast('Save copiado'); shutBox(); } catch { document.querySelector<HTMLTextAreaElement>('.savebox')?.select(); setErr('Copie o texto selecionado: este navegador não deixou copiar sozinho.'); } };
  return (
    <div class="layer" data-layer>
      <Window title={b.title} onClose={shutBox}>
        <p class="small">{b.load ? 'Cole aqui o texto do save que você copiou.' : 'Guarde este texto para levar seu progresso a outro aparelho.'}</p>
        <textarea class="savebox" rows={6} value={v} readOnly={!b.load} onInput={(e) => setV(e.currentTarget.value)} />
        {err && <p class="err" role="alert">{err}</p>}
        <div class="row">{b.load ? <Button kind="main" onClick={() => void b.load!(v).then((e) => { if (e) setErr(e); else shutBox(); })}>Carregar</Button> : <Button kind="main" first onClick={() => void copy()}>Copiar</Button>}</div>
      </Window>
    </div>
  );
}
export function Credits() {
  return (
    <div class="layer" data-layer>
      <Window title="Créditos" onClose={() => close('credits')}>
        <p>Roda das Almas, versão de teste até a segunda chefe. Direção de Felipe Hendeson, desenvolvimento com Claude.</p>
        <p>Personagens, animações, armas e masmorra: pacotes KayKit de Kay Lousberg (CC0). Corpo humano de base: MakeHuman (CC0). Fontes: Chakra Petch e Alegreya Sans (SIL Open Font License). Motor de imagem three.js (MIT), física Rapier (Apache 2.0), interface Preact (MIT).</p>
        <p>Músicas, sons, painéis, Roca, Roda e efeitos são gerados pelo próprio código do jogo.</p>
        <Button first back onClick={() => close('credits')}>Voltar</Button>
      </Window>
    </div>
  );
}
export function End() {
  const s = game.save!;
  return (
    <div class="layer" data-layer>
      <Window title="Fim desta versão" onClose={() => close('end')}>
        <p class="lead">Você saiu do Poço, descobriu do que a Roda se alimenta e tem a peça para subir à Fundição das Almas. Aurel está lá em cima, faz três anos, sem saber que você voltou. A história continua na próxima versão.</p>
        <dl class="stats"><div><dt>Tempo de jogo</dt><dd>{time(s.playtimeMs)}</dd></div><div><dt>Mortes</dt><dd>{s.stats.deaths}</dd></div><div><dt>Mortes para Cravo</dt><dd>{Number(s.world.flags.deaths_cravo ?? 0)}</dd></div><div><dt>Mortes para a Sóror</dt><dd>{Number(s.world.flags.deaths_catraca ?? 0)}</dd></div><div><dt>Aparos</dt><dd>{s.stats.parries}</dd></div><div><dt>Nível</dt><dd>{s.hero.level}</dd></div><div><dt>Lembranças</dt><dd>{s.world.memories.length} de {Object.keys(MEMORIES).length}</dd></div></dl>
        <div class="row"><Button first back kind="main" onClick={() => { close('end'); touched(); }}>Continuar no Patamar</Button></div>
        <p class="small">Você pode continuar explorando, girar a Roda e melhorar armas. Para testar outra classe, comece uma nova história na tela de título.</p>
      </Window>
    </div>
  );
}
