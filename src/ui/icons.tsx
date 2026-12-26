/** Ícones de traço, 24×24. Cada técnica tem o seu. */
const D: Record<string, string> = {
  light: 'M5 19 18 6M15 4l5 5M4 16l4 4', heavy: 'M4 20 14 10M11 5c5-3 9 1 8 7l-4-2-4-5Z', guard: 'M12 3 5 6v6c0 5 3 8 7 9 4-1 7-4 7-9V6Z', dodge: 'M4 8h9a4 4 0 0 1 0 8H9M4 8l3-3M4 8l3 3M14 20h6',
  lock: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9l3 3-3 3-3-3Z', flask: 'M10 3h4M11 3v5l-4 7a4 4 0 0 0 4 6h2a4 4 0 0 0 4-6l-4-7V3M8 15h8', interact: 'M8 12V6a1.5 1.5 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11 6a1.500 1.500 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4-2-6-6l-1-2c1-1 2-1 3 0Z',
  item: 'M20 4 9 15M9 15l-5 5M7 13l4 4', menu: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21c0-5 3-7 7-7s7 2 7 7', pause: 'M8 5v14M16 5v14', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  corte_crescente: 'M5 19C15 19 20 13 19 4c-3 7-8 11-14 15Z', passo_relampago: 'M13 3 6 13h5l-1 8 8-11h-5Z', lanca_arcana: 'M4 20 17 7M13 4l7 0 0 7ZM7 13l4 4', pulso_repulsor: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  passo_sombrio: 'M12 3a8 8 0 1 0 9 9M15 3l6 0 0 6M21 3l-8 8', leque_laminas: 'M12 20V5M12 20 6 7M12 20l6-13M12 20 3 13M12 20l9-7', investida_escudo: 'M9 4 4 6v6c0 4 2 6 5 7 3-1 5-3 5-7V6ZM17 8l4 4-4 4', brado: 'M4 10v4l8 4V6ZM16 9c1 2 1 4 0 6M19 6c3 4 3 8 0 12',
  fio_mana: 'M3 12c4-6 6 6 10 0s5 2 8 0', salto_runa: 'M12 3l7 9-7 9-7-9ZM12 8v8M9 12h6', puxao: 'M4 12h13M9 7l-5 5 5 5M20 7v10', divida: 'M12 21c-5-4-8-7-8-11a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 4-3 7-8 11ZM9 11h6',
  dom_faisca: 'M12 21c-4 0-6-3-6-6 0-4 4-5 4-11 4 2 8 6 8 11 0 3-2 6-6 6Z', dom_lobo: 'M4 5l4 3h8l4-3-1 9-7 6-7-6ZM9 12h.1M15 12h.1', dom_relogio: 'M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 9v4l3 2M10 2h4', dom_punho: 'M6 10V7h3V5h3v1h3v1h3v7c0 4-2 6-6 6s-6-3-6-6ZM9 7v5M12 6v6M15 7v5',
  dom_copista: 'M5 4h10v12H5ZM9 20h10V8', dom_gravidade: 'M12 3v11M7 9l5 5 5-5M4 20h16', dom_devolucao: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5M12 9v6M9 12h6',
};
export const Icon = ({ id, size }: { id: string; size?: number }) => (
  <svg class="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={D[id] ?? D.lock} /></svg>
);
