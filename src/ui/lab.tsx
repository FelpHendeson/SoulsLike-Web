import { useEffect, useState } from 'preact/hooks';
import { CLASSES } from '../data/classes';
import { ENEMIES } from '../data/enemies';
import { PATHS } from '../data/evolution';
import type { ClassId } from '../data/types';
import { FAMILIES, WEAPONS } from '../data/weapons';
import { GIFTS } from '../data/wheel';
import { game } from '../game/game';
import { DEFAULT_LAB_CONFIG, type LabConfig } from '../game/lab';
import { device, glyph } from '../input/input';
import { close, layers, rev, touched } from './state';
import { Button, Window, num } from './widgets';
import './lab.css';

const classes = (Object.keys(CLASSES) as ClassId[]).filter((id) => CLASSES[id].enabled);
const enemies = Object.keys(ENEMIES);
const weapons = [null, ...Object.keys(WEAPONS)];
const gifts = [null, ...Object.keys(GIFTS)];
const stages: LabConfig['stage'][] = [1, 2, 3];
const counts = [0, 1, 2, 3, 4, 5, 6];
const randomSeed = () => crypto.getRandomValues(new Int32Array(1))[0]!;

/** Setas reais, não menus que dependem dos eventos nativos do seletor. */
function Cycle<T>({ label, items, value, format, change, first = false, detail }: {
  label: string; items: readonly T[]; value: T; format: (value: T) => string;
  change: (value: T) => void; first?: boolean; detail?: string;
}) {
  const i = Math.max(0, items.indexOf(value));
  const move = (delta: number) => change(items[(i + delta + items.length) % items.length]!);
  return <div class="lab-field">
    <span class="lab-label">{label}</span>
    <div class="lab-cycler" role="group" aria-label={label}>
      <Button first={first} class="lab-arrow" label={`Anterior: ${label}`} disabled={items.length <= 1} onClick={() => move(-1)}>‹</Button>
      <output aria-live="polite">{format(items[i]!)}</output>
      <Button class="lab-arrow" label={`Próximo: ${label}`} disabled={items.length <= 1} onClick={() => move(1)}>›</Button>
    </div>
    {detail && <small>{detail}</small>}
  </div>;
}

export function LabPanel() {
  const [config, setConfig] = useState<LabConfig>(() => ({ ...game.labConfig }));
  const [seed, setSeed] = useState(String(config.seed));
  const paths = PATHS[config.classId];
  const cls = CLASSES[config.classId];
  const target = ENEMIES[config.enemyId]!;
  const path = paths.find((p) => p.id === config.branch) ?? paths[0]!;
  const max = target.boss ? 1 : 6;
  const patch = (p: Partial<LabConfig>) => setConfig((c) => ({ ...c, ...p }));
  const changeClass = (classId: ClassId) => patch({ classId, branch: PATHS[classId][0]!.id, weapon: null });
  const changeEnemy = (enemyId: string) => patch({ enemyId, enemyCount: Math.min(config.enemyCount, ENEMIES[enemyId]!.boss ? 1 : 6) });
  const parsedSeed = Number(seed.trim());
  const validSeed = seed.trim() !== '' && Number.isInteger(parsedSeed) && parsedSeed >= -2147483648 && parsedSeed <= 2147483647;
  const changeSeed = (delta: number) => setSeed(String(Math.max(-2147483648, Math.min(2147483647, (validSeed ? parsedSeed : DEFAULT_LAB_CONFIG.seed) + delta))));
  const pending = !validSeed || (Object.keys(config) as (keyof LabConfig)[]).some((key) => (key === 'seed' ? parsedSeed : config[key]) !== game.labConfig[key]);
  const resume = () => { close('lab'); close('pause'); touched(); };
  const apply = () => { if (!validSeed) return; game.resetLab({ ...config, seed: parsedSeed }); resume(); };
  const reset = () => { game.resetLab(); resume(); };
  const restore = () => { game.restoreLab(); resume(); };
  const defaults = () => { setConfig({ ...DEFAULT_LAB_CONFIG }); setSeed(String(DEFAULT_LAB_CONFIG.seed)); };
  const stageName = config.stage === 1 ? cls.name : config.stage === 2 ? path.second.name : path.third.name;
  return <div class="layer" data-layer>
    <Window wide class="lab-panel" title="Configurar laboratório" onClose={() => close('lab')}
      foot={<div class="lab-actions">
        <Button kind="main" onClick={apply} disabled={!validSeed}>Aplicar e reiniciar</Button>
        <Button onClick={reset}>Reiniciar atual</Button>
        <Button onClick={restore}>Repor vida e recursos</Button>
        <Button kind="quiet" onClick={defaults}>Configuração padrão</Button>
      </div>}>
      <p class="lab-description">Experiência isolada, com conteúdo provisório. Aplicar recria a sala; Reiniciar atual preserva o equipamento e as técnicas em uso.</p>
      <div class="lab-grid">
        <section class="lab-section" aria-label="Personagem">
          <h3>Personagem</h3>
          <Cycle label="Classe" items={classes} value={config.classId} format={(id) => CLASSES[id].name} change={changeClass} first />
          <Cycle label="Estágio" items={stages} value={config.stage} format={(n) => String(n)} change={(stage) => patch({ stage })} detail={config.stage === 1 ? stageName : stageName + ' · atributos base'} />
          <Cycle label="Caminho" items={paths.map((p) => p.id)} value={path.id}
            format={(id) => { const p = paths.find((p) => p.id === id)!; return config.stage === 3 ? p.third.name : p.second.name; }}
            change={(branch) => patch({ branch })} detail={config.stage === 1 ? 'O caminho vale a partir do estágio 2.' : undefined} />
          <Cycle label="Arma" items={weapons} value={config.weapon} format={(id) => id ? WEAPONS[id]!.name : 'Padrão da classe'}
            change={(weapon) => patch({ weapon })} detail={FAMILIES[WEAPONS[config.weapon ?? cls.weapon]!.family].name} />
          <Cycle label="Dom" items={gifts} value={config.gift} format={(id) => id ? GIFTS[id]!.name : 'Nenhum'} change={(gift) => patch({ gift })} />
        </section>
        <section class="lab-section" aria-label="Arena">
          <h3>Arena</h3>
          <Cycle label="Alvo" items={enemies} value={config.enemyId} format={(id) => ENEMIES[id]!.name}
            change={changeEnemy} detail={target.boss ? 'Chefe · no máximo 1 alvo.' : undefined} />
          <Cycle label="Quantidade" items={counts.slice(0, max + 1)} value={config.enemyCount}
            format={(n) => n === 0 ? '0 · sala vazia' : String(n)} change={(enemyCount) => patch({ enemyCount })} />
          <div class="lab-field">
            <span class="lab-label">Recursos ilimitados</span>
            <Button class={config.infiniteResources ? 'lab-toggle-on' : ''} label={`Recursos ilimitados: ${config.infiniteResources ? 'ativados' : 'desativados'}`} onClick={() => patch({ infiniteResources: !config.infiniteResources })}>{config.infiniteResources ? 'Ativados' : 'Desativados'}</Button>
          </div>
          <div class="lab-field">
            <label class="lab-label" for="lab-seed">Semente</label>
            <div class="lab-seed">
              <Button class="lab-arrow" label="Diminuir semente" onClick={() => changeSeed(-1)}>−</Button>
              <input id="lab-seed" type="number" inputMode="numeric" min={-2147483648} max={2147483647} value={seed} onInput={(e) => setSeed(e.currentTarget.value)} aria-invalid={!validSeed} />
              <Button class="lab-arrow" label="Aumentar semente" onClick={() => changeSeed(1)}>+</Button>
            </div>
            <div class="lab-seed-actions">
              <Button onClick={() => setSeed(String(randomSeed()))}>Aleatória</Button>
              <Button kind="quiet" onClick={() => setSeed(String(DEFAULT_LAB_CONFIG.seed))}>Padrão</Button>
            </div>
            <small class={validSeed ? '' : 'err'}>{validSeed ? 'Repita a mesma semente para comparar testes.' : 'Use um inteiro entre −2147483648 e 2147483647.'}</small>
          </div>
          <p class="lab-status" role="status">{pending ? 'Configuração alterada; aplique para testar.' : 'Configuração atual.'}</p>
        </section>
      </div>
    </Window>
  </div>;
}

/** O HUD técnico é discreto e independente do HUD de combate. */
export function LabHud() {
  void rev.value;
  const read = () => ({ alive: game.world?.enemies.filter((e) => e.hp > 0).length ?? 0, ...game.labMetrics });
  const [sample, setSample] = useState(read);
  useEffect(() => {
    setSample(read());
    const timer = window.setInterval(() => setSample((old) => {
      const current = read();
      return old.alive === current.alive && old.hits === current.hits && old.damageDealt === current.damageDealt && old.lastHit === current.lastHit ? old : current;
    }), 250);
    return () => window.clearInterval(timer);
  }, []);
  return <aside class={`lab-hud on-${device.value}`} hidden={layers.value.length > 0}>
    <b>Laboratório</b>
    <span>Alvos vivos: <strong>{sample.alive}</strong></span>
    <span class="lab-hud-metric">Acertos: {sample.hits} · Dano: {num(sample.damageDealt)}</span>
    <span class="lab-hud-metric">Último golpe: {sample.hits ? num(sample.lastHit ?? 0) : '—'}</span>
    <small class="lab-hud-help">{device.value === 'touch' ? 'Pausa' : device.value === 'pad' ? glyph('pause') : 'Esc'} · Configurar</small>
  </aside>;
}
