import type { Family, FamilyDef, WeaponDef } from './types';

/** Ritmo de cada família (spec 03). O pesado usa os fatores de HEAVY. */
export const FAMILIES: Record<Family, FamilyDef> = {
  espada: { name: 'Espada', scale: 1, attr: ['forca', 'destreza'], windup: 220, active: 120, recovery: 380, range: 2.4, staminaLight: 13, staminaHeavy: 26, light: [1, 1, 1.2], heavy: 1.8, charged: 2.6, postureMul: 1, clips: ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop'], heavyClip: '1H_Melee_Attack_Stab', idle: 'Idle' },
  espadao: { name: 'Espadão', scale: 1, attr: ['forca'], windup: 420, active: 160, recovery: 570, range: 3.1, staminaLight: 18, staminaHeavy: 34, light: [1, 1, 1.3], heavy: 1.8, charged: 2.8, postureMul: 1.5, clips: ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'], heavyClip: '2H_Melee_Attack_Stab', idle: '2H_Melee_Idle' },
  machado: { name: 'Machado e escudo', scale: 0.95, attr: ['forca'], windup: 290, active: 130, recovery: 460, range: 2.3, staminaLight: 15, staminaHeavy: 28, light: [1, 1, 1.2], heavy: 1.8, charged: 2.6, postureMul: 1, shield: true, clips: ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop'], heavyClip: '1H_Melee_Attack_Chop', idle: 'Idle' },
  adagas: { name: 'Adagas', scale: 1.1, attr: ['destreza'], windup: 120, active: 90, recovery: 220, range: 1.8, staminaLight: 9, staminaHeavy: 24, light: [1, 1, 0.6], heavy: 2.2, charged: 3, postureMul: 0.6, clips: ['Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Stab'], heavyClip: 'Dualwield_Melee_Attack_Stab', idle: 'Idle' },
  cajado: { name: 'Cajado', scale: 1.2, attr: ['arcano'], windup: 240, active: 60, recovery: 380, range: 14, staminaLight: 10, staminaHeavy: 26, light: [1, 1, 1.3], heavy: 2, charged: 3, postureMul: 1, clips: ['Spellcast_Shoot', 'Spellcast_Shoot', 'Spellcast_Raise'], heavyClip: 'Spellcast_Long', idle: 'Idle' },
  foice: { name: 'Foice', scale: 1.05, attr: ['destreza', 'arcano'], windup: 360, active: 180, recovery: 460, range: 3, staminaLight: 16, staminaHeavy: 30, light: [1, 1, 1.3], heavy: 1.8, charged: 2.7, postureMul: 1, clips: ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'], heavyClip: '2H_Melee_Attack_Stab', idle: '2H_Melee_Idle' },
};

/** O pesado é mais lento que o leve médio; segurar por `charge` transforma em carregado. */
export const HEAVY = { windup: 1.6, recovery: 1.3, charge: 550, maxHold: 1400 };

const list: WeaponDef[] = [
  { id: 'esp_recruta', name: 'Espada de Recruta', family: 'espada', base: 62, text: 'Simples e equilibrada. Boa para aprender.' },
  { id: 'esp_vidro', name: 'Espada de Vidro', family: 'espada', base: 60, text: 'Causa 25% mais dano enquanto a sua vida está cheia.' },
  { id: 'edo_sino', name: 'Badalo', family: 'espadao', base: 98, text: 'Pedaço de um sino. Lento e forte. O golpe pesado carregado empurra os inimigos.', bonus: { chargedPush: 2 } },
  { id: 'mac_lenha', name: 'Machado de Lenha', family: 'machado', base: 74, text: 'Vem com escudo, que segura todo o dano enquanto você tiver Fôlego.' },
  { id: 'mac_carcereiro', name: 'Tranca de Cravo', family: 'machado', base: 76, text: 'O machado de Cravo. Defender gasta 15% menos Fôlego.', bonus: { blockStamina: 0.85 } },
  { id: 'ada_presas', name: 'Presas Gêmeas', family: 'adagas', base: 38, text: 'Muito rápidas, mas desequilibram pouco o inimigo.' },
  { id: 'ada_agulhas', name: 'Agulhas de Nona', family: 'adagas', base: 36, text: 'Cada golpe acumula 6 de Corte de Fio. Em 100, o seguinte arranca 8% da vida do alvo; em chefes, menos.', bonus: { cut: 6 } },
  { id: 'caj_freixo', name: 'Cajado de Freixo', family: 'cajado', base: 46, text: 'Atira mana de longe, até 14 m.' },
  { id: 'caj_rosario', name: 'Rosário de Fichas', family: 'cajado', base: 45, text: 'O terceiro golpe seguido solta três projéteis, com metade do dano cada.', bonus: { beads: 3 } },
  { id: 'foi_tecelao', name: 'Foice de Tecelão', family: 'foice', base: 84, text: 'Lenta, com alcance longo. Feita para cortar fios.' },
  { id: 'foi_osso', name: 'Fêmur Longo', family: 'foice', base: 82, text: 'Golpes críticos curam 6% da sua vida.', bonus: { critHeal: 0.06 } },
];
export const WEAPONS: Record<string, WeaponDef> = Object.fromEntries(list.map((w) => [w.id, w]));
