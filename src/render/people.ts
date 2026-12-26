import { settings } from '../platform/settings';
import { isLoaded, loadLate, type Sculpted } from './assets';
import { Character } from './character';

/** Quem tem modelo próprio fora do herói e de Cravo: os inimigos do Poço e os moradores do Patamar. */
export type Folk = 'colono' | 'besteiro' | 'guarda' | 'npc_bento' | 'npc_zita' | 'npc_tome';
const MODEL: Record<Folk, Sculpted> = { colono: 'colono', besteiro: 'besteiro', guarda: 'esquecido', npc_bento: 'bento', npc_zita: 'zita', npc_tome: 'tome' };
/** Na ordem em que aparecem na primeira zona. */
export const PIT: Folk[] = ['colono', 'besteiro', 'guarda'];
export const isFolk = (id: string): id is Folk => id in MODEL;
export const TOWN: Folk[] = ['npc_bento', 'npc_zita', 'npc_tome'];

/** Baixa os modelos que faltam; estes arquivos ficam fora do primeiro download. */
export const loadFolk = (list: Folk[]) => Promise.all(list.map((f) => loadLate(MODEL[f]))).then(() => {});
/** Verdadeiro se quem está em cena ainda usa o modelo antigo e o novo já chegou. */
export const outdated = (who: Folk, c: Character) => settings.value.visual !== 'antigo' && c.model !== MODEL[who] && isLoaded(MODEL[who]);

/** O modelo novo, se já chegou; até lá, ou no visual antigo, o da KayKit. */
export function makeFolk(who: Folk, scale = 1, old = settings.value.visual === 'antigo'): Character {
  if (!old && isLoaded(MODEL[who])) {
    if (who === 'colono') { const c = new Character('colono', scale); c.setGlow('#ffb347'); return c; }
    if (who === 'besteiro') { const c = new Character('besteiro', scale); c.hold('r', 'arma_besta'); c.carry(false, 'besta'); c.setGlow('#ff5a3c'); return c; }
    if (who === 'guarda') {
      const c = new Character('esquecido', scale);
      c.hold('r', 'arma_guarda'); c.hold('l', 'arma_torre'); c.carry(true, 'escudo'); c.setGlow('#a9c8ff');
      return c;
    }
    if (who === 'npc_bento') { const c = new Character('bento', 1, { skin: '#c49a80', hair: '#c4c0c8' }); c.hold('r', 'arma_martelo'); return c; }
    if (who === 'npc_zita') return new Character('zita', 1, { skin: '#d3ab8d', hair: '#f4f1fa' });
    return new Character('tome', 1, { skin: '#a87450', hair: '#2a2430' });
  }
  if (who === 'colono') { const c = new Character('skeleton_minion', scale); c.materials[0]!.u.glow.value.set('#ffb347'); c.materials[0]!.u.tint.value.set('#d9e2cf'); return c; }
  if (who === 'besteiro') { const c = new Character('skeleton_rogue', scale); c.hold('r', 'Skeleton_Crossbow', 1.15); c.materials[0]!.u.glow.value.set('#ff5a3c'); return c; }
  if (who === 'guarda') {
    const c = new Character('knight', scale);
    c.hold('r', 'sword_1handed', 1.15); c.hold('l', 'shield_square', 1.1);
    for (const m of c.materials) { m.u.gray.value = 0.72; m.u.tint.value.set('#aebcd0'); }
    return c;
  }
  if (who === 'npc_bento') { const c = new Character('barbarian', 1.08, { cloth: '#5a3a2a', hair: '#8b8890' }, /Hat|Cape/); c.hold('r', 'axe_1handed'); return c; }
  return who === 'npc_zita' ? new Character('mage', 0.9, { cloth: '#6b3f52', hair: '#d5d3dc' }) : new Character('rogue', 1, { cloth: '#8a6a3a', hair: '#1D1A24' });
}
