import { hasOldBodies, isLoaded, loadBoneArms, loadLate, oldLook, type Sculpted, weapons } from './assets';
import { Character } from './character';
import type { Load } from './retarget';

/** Quem tem modelo próprio fora do herói e de Cravo: os inimigos de cada zona, os moradores do Patamar e quem aparece no prólogo. */
export type Folk = 'colono' | 'besteiro' | 'guarda' | 'ossario' | 'lanceiro' | 'acolita' | 'porta-osso' | 'catraca' | 'npc_bento' | 'npc_zita' | 'npc_tome' | 'marga' | 'crianca' | 'aurel' | 'othon';
const MODEL: Record<Folk, Sculpted> = { colono: 'colono', besteiro: 'besteiro', guarda: 'esquecido', ossario: 'ossario', lanceiro: 'lanceiro', acolita: 'acolita', 'porta-osso': 'portaosso', catraca: 'catraca', npc_bento: 'bento', npc_zita: 'zita', npc_tome: 'tome', marga: 'marga', crianca: 'crianca', aurel: 'aurel', othon: 'othon' };
/** Na ordem em que aparecem na primeira zona. */
export const PIT: Folk[] = ['colono', 'besteiro', 'guarda'];
/** Os do Ossuário, com as armas de osso deles. */
export const CRYPT: Folk[] = ['ossario', 'lanceiro', 'acolita', 'porta-osso', 'catraca'];
export const isFolk = (id: string): id is Folk => id in MODEL;
export const TOWN: Folk[] = ['npc_bento', 'npc_zita', 'npc_tome'];
/** Na ordem em que entram nos quadros do prólogo. */
export const TALE: Folk[] = ['marga', 'crianca', 'aurel', 'othon'];
/** A criança é modelada em tamanho de adulto, para os clipes servirem. */
const KID = 0.68;

/** Baixa os modelos que faltam; estes arquivos ficam fora do primeiro download. */
export const loadFolk = (list: Folk[]) => Promise.all([...list.map((f) => loadLate(MODEL[f])), ...(list.some((f) => CRYPT.includes(f)) ? [loadBoneArms()] : [])]).then(() => {});
const ARM: Partial<Record<Folk, { r: string; glow: string; two?: boolean; load?: Load }>> = {
  ossario: { r: 'arma_osso', glow: '#9dffc0' }, lanceiro: { r: 'arma_lanca', glow: '#9dffc0', two: true }, acolita: { r: 'arma_livro', glow: '#ffcf7a' },
  'porta-osso': { r: 'arma_femur', glow: '#ff9a4a', two: true }, catraca: { r: 'arma_conta', glow: '#9dffc0', load: 'cajado' },
};
const ready = (who: Folk) => isLoaded(MODEL[who]) && (!ARM[who] || weapons.has(ARM[who]!.r));
/** Verdadeiro se quem está em cena ainda usa o modelo antigo e o novo já chegou. */
export const outdated = (who: Folk, c: Character) => !oldLook() && c.model !== MODEL[who] && ready(who);

/** Quem ainda não chegou aparece como um vulto, no corpo do herói, até o modelo dele chegar. */
function shade(who: Folk, scale: number): Character {
  const c = new Character('descartado', who === 'crianca' ? scale * KID : scale);
  c.shade();
  return c;
}
/** O modelo novo, se já chegou, ou o vulto dele. No visual antigo, o da KayKit. */
export function makeFolk(who: Folk, scale = 1, old = oldLook()): Character {
  const arm = ARM[who];
  if (!old && ready(who)) {
    if (arm) { const c = new Character(MODEL[who], scale); c.hold('r', arm.r); if (arm.two || arm.load) c.carry(!!arm.two, arm.load); c.setGlow(arm.glow); return c; }
    if (who === 'colono') { const c = new Character('colono', scale); c.setGlow('#ffb347'); c.materials[0]!.u.tint.value.setScalar(1.3); return c; }
    if (who === 'besteiro') { const c = new Character('besteiro', scale); c.hold('r', 'arma_besta'); c.carry(false, 'besta'); c.setGlow('#ff5a3c'); return c; }
    if (who === 'guarda') {
      const c = new Character('esquecido', scale);
      c.hold('r', 'arma_guarda'); c.hold('l', 'arma_torre'); c.carry(true, 'escudo'); c.setGlow('#a9c8ff');
      return c;
    }
    if (who === 'npc_bento') { const c = new Character('bento', 1, { skin: '#c49a80', hair: '#c4c0c8' }); c.hold('r', 'arma_martelo'); return c; }
    if (who === 'npc_zita') return new Character('zita', 1, { skin: '#d3ab8d', hair: '#f4f1fa' });
    if (who === 'marga') return new Character('marga', scale, { skin: '#dba27c', hair: '#6a4432', cloth: '#f3be95' });
    if (who === 'crianca') return new Character('crianca', scale * KID, { skin: '#f6cba8', hair: '#ffd694', cloth: '#efe4cc' });
    if (who === 'aurel') return new Character('aurel', scale, { skin: '#f3c8a4', hair: '#ffd694' });
    if (who === 'othon') return new Character('othon', scale, { skin: '#e2bfa6', hair: '#eeeaf2' });
    return new Character('tome', 1, { skin: '#a87450', hair: '#2a2430' });
  }
  if (!old || !hasOldBodies()) return shade(who, scale);
  if (who === 'colono') { const c = new Character('skeleton_minion', scale); c.materials[0]!.u.glow.value.set('#ffb347'); c.materials[0]!.u.tint.value.set('#d9e2cf'); return c; }
  if (who === 'besteiro') { const c = new Character('skeleton_rogue', scale); c.hold('r', 'Skeleton_Crossbow', 1.15); c.materials[0]!.u.glow.value.set('#ff5a3c'); return c; }
  if (arm) {
    // No visual antigo, os esqueletos da KayKit fazem o papel, cada um com a cor e a arma mais próxima.
    const c = new Character(who === 'ossario' || who === 'porta-osso' ? 'skeleton_minion' : 'skeleton_rogue', scale);
    c.hold('r', who === 'ossario' ? 'sword_1handed' : who === 'porta-osso' ? 'axe_2handed' : 'staff', 1.1);
    c.materials[0]!.u.glow.value.set(arm.glow); c.materials[0]!.u.tint.value.set(who === 'acolita' || who === 'catraca' ? '#a8c4b0' : '#efe6cf');
    return c;
  }
  if (who === 'guarda') {
    const c = new Character('knight', scale);
    c.hold('r', 'sword_1handed', 1.15); c.hold('l', 'shield_square', 1.1);
    for (const m of c.materials) { m.u.gray.value = 0.72; m.u.tint.value.set('#aebcd0'); }
    return c;
  }
  if (who === 'marga') return new Character('mage', scale, { cloth: '#b5653f', hair: '#8b6a5a', skin: '#c98d62' }, /Hat|Cape/);
  if (who === 'crianca') return new Character('knight', scale * 0.66, { hair: '#e8c56a', cloth: '#e9e2d0' }, /Helmet|Cape/, false);
  if (who === 'aurel') return new Character('knight', scale * 1.05, { hair: '#e8c56a', cloth: '#fff6e0' }, /Helmet/);
  if (who === 'othon') return new Character('mage', scale * 1.12, { cloth: '#b3263a', hair: '#d9d6e0' }, /Hat/);
  if (who === 'npc_bento') { const c = new Character('barbarian', 1.08, { cloth: '#5a3a2a', hair: '#8b8890' }, /Hat|Cape/); c.hold('r', 'axe_1handed'); return c; }
  return who === 'npc_zita' ? new Character('mage', 0.9, { cloth: '#6b3f52', hair: '#d5d3dc' }) : new Character('rogue', 1, { cloth: '#8a6a3a', hair: '#1D1A24' });
}
