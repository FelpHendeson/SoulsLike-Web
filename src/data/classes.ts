import type { Attr, ClassDef, ClassId } from './types';

export const ATTRS: { id: Attr; name: string; text: string }[] = [
  { id: 'vigor', name: 'Vigor', text: 'Vida máxima' },
  { id: 'folego', name: 'Fôlego', text: 'Fôlego máximo' },
  { id: 'forca', name: 'Força', text: 'Dano de espada, espadão e machado' },
  { id: 'destreza', name: 'Destreza', text: 'Dano de espada, adagas e foice' },
  { id: 'arcano', name: 'Arcano', text: 'Dano de cajado e foice' },
  { id: 'espirito', name: 'Espírito', text: 'Mana ou Aura máxima' },
];

export const CLASSES: Record<ClassId, ClassDef> = {
  espadachim: { enabled: true, weight: 22.5, id: 'espadachim', name: 'Espadachim', energy: 'aura', rank: 'comum', tagline: 'Ritmo e aparo', color: '#FFC24A', weapon: 'esp_recruta', favored: ['espada', 'espadao'], start: { destreza: 2 }, skills: ['corte_crescente', 'passo_relampago'], passive: { name: 'Fio Contínuo', text: 'Cada golpe seguido sem levar dano dá 3% de dano, até 15%.' } },
  mago: { enabled: true, weight: 22.5, id: 'mago', name: 'Mago', energy: 'mana', rank: 'comum', tagline: 'Distância e preparo', color: '#58B7FF', weapon: 'caj_freixo', favored: ['cajado'], start: { arcano: 2 }, skills: ['lanca_arcana', 'pulso_repulsor'], passive: { name: 'Círculo de Mana', text: '1,5 s sem ser atingido: o próximo feitiço causa 20% a mais.' } },
  assassino: { enabled: true, weight: 22.5, id: 'assassino', name: 'Assassino', energy: 'aura', rank: 'comum', tagline: 'Abertura e fuga', color: '#B06BFF', weapon: 'ada_presas', favored: ['adagas'], start: { destreza: 2 }, skills: ['passo_sombrio', 'leque_laminas'], passive: { name: 'Ponto Cego', text: 'Pelas costas, 25% a mais. Golpe crítico de 3,6×.' } },
  guardiao: { enabled: true, weight: 22.5, id: 'guardiao', name: 'Guardião', energy: 'aura', rank: 'comum', tagline: 'Firmeza e resposta', color: '#FF9A4A', weapon: 'mac_lenha', favored: ['machado'], start: { vigor: 2 }, skills: ['investida_escudo', 'brado'], passive: { name: 'Pé no Chão', text: 'Golpes leves não interrompem seu pesado. Bloquear gasta 25% menos.' } },
  lamina: { enabled: true, weight: 5, id: 'lamina', name: 'Lâmina Arcana', energy: 'mana', rank: 'único', tagline: 'Alterna aço e feitiço', color: '#7FE0FF', weapon: 'esp_vidro', favored: ['espada', 'cajado'], start: { arcano: 2 }, skills: ['fio_mana', 'salto_runa'], passive: { name: 'Fio Duplo', text: 'Depois de um feitiço, os 3 golpes seguintes causam 20% a mais.' } },
  ceifador: { enabled: true, weight: 5, id: 'ceifador', name: 'Ceifador de Fios', energy: 'mana', rank: 'único', tagline: 'Troca vida por poder', color: '#D66BFF', weapon: 'foi_tecelao', favored: ['foice'], start: { espirito: 2 }, skills: ['puxao', 'divida'], passive: { name: 'Fio Solto', text: 'Cada golpe acumula 20 de Corte de Fio. Em 100, o golpe seguinte abre a costura do alvo.' } },
};
