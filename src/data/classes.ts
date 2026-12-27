import type { Attr, ClassDef, ClassId } from './types';

export const ATTRS: { id: Attr; name: string; text: string }[] = [
  { id: 'vigor', name: 'Vigor', text: 'Mais vida' },
  { id: 'folego', name: 'Fôlego', text: 'Mais Fôlego para atacar, esquivar e defender' },
  { id: 'forca', name: 'Força', text: 'Mais dano com espada, espadão e machado' },
  { id: 'destreza', name: 'Destreza', text: 'Mais dano com espada, adagas e foice' },
  { id: 'arcano', name: 'Arcano', text: 'Mais dano com cajado e foice' },
  { id: 'espirito', name: 'Espírito', text: 'Mais Aura ou Mana para técnicas' },
];

export const CLASSES: Record<ClassId, ClassDef> = {
  espadachim: { enabled: true, weight: 22.5, id: 'espadachim', name: 'Espadachim', energy: 'aura', rank: 'comum', tagline: 'Luta de perto, com equilíbrio. Boa escolha para começar', color: '#FFC24A', weapon: 'esp_recruta', favored: ['espada', 'espadao'], start: { destreza: 2 }, skills: ['corte_crescente', 'passo_relampago'], passive: { name: 'Fio Contínuo', text: 'Cada acerto sem levar dano aumenta o seu dano em 3%, até 15%.' } },
  mago: { enabled: true, weight: 22.5, id: 'mago', name: 'Mago', energy: 'mana', rank: 'comum', tagline: 'Ataca de longe com feitiços', color: '#58B7FF', weapon: 'caj_freixo', favored: ['cajado'], start: { arcano: 2 }, skills: ['lanca_arcana', 'pulso_repulsor'], passive: { name: 'Círculo de Mana', text: 'Fique 1,5 s sem levar dano e o próximo feitiço causa 20% mais dano.' } },
  assassino: { enabled: true, weight: 22.5, id: 'assassino', name: 'Assassino', energy: 'aura', rank: 'comum', tagline: 'Rapidez e golpes pelas costas', color: '#B06BFF', weapon: 'ada_presas', favored: ['adagas'], start: { destreza: 2 }, skills: ['passo_sombrio', 'leque_laminas'], passive: { name: 'Ponto Cego', text: 'Golpes pelas costas causam 25% mais dano, e os críticos são mais fortes.' } },
  guardiao: { enabled: true, weight: 22.5, id: 'guardiao', name: 'Guardião', energy: 'aura', rank: 'comum', tagline: 'Aguenta firme atrás do escudo e responde', color: '#FF9A4A', weapon: 'mac_lenha', favored: ['machado'], start: { vigor: 2 }, skills: ['investida_escudo', 'brado'], passive: { name: 'Pé no Chão', text: 'Golpes leves não interrompem o seu golpe pesado. Defender gasta 25% menos Fôlego.' } },
  lamina: { enabled: true, weight: 5, id: 'lamina', name: 'Lâmina Arcana', energy: 'mana', rank: 'único', tagline: 'Mistura espada e feitiço', color: '#7FE0FF', weapon: 'esp_vidro', favored: ['espada', 'cajado'], start: { arcano: 2 }, skills: ['fio_mana', 'salto_runa'], passive: { name: 'Fio Duplo', text: 'Depois de usar um feitiço, seus 3 próximos golpes causam 20% mais dano.' } },
  ceifador: { enabled: true, weight: 5, id: 'ceifador', name: 'Ceifador de Fios', energy: 'mana', rank: 'único', tagline: 'Gasta a própria vida para ganhar poder. Difícil', color: '#D66BFF', weapon: 'foi_tecelao', favored: ['foice'], start: { espirito: 2 }, skills: ['puxao', 'divida'], passive: { name: 'Fio Solto', text: 'A cada 5 acertos no mesmo inimigo, o golpe seguinte causa um dano extra grande: o Corte de Fio.' } },
};
