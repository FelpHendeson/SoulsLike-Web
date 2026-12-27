/** Ícones de traço, 24×24. Cada técnica tem o seu. */
const D: Record<string, string> = {
  light: 'M5 19 18 6M15 4l5 5M4 16l4 4', heavy: 'M4 20 14 10M11 5c5-3 9 1 8 7l-4-2-4-5Z', guard: 'M12 3 5 6v6c0 5 3 8 7 9 4-1 7-4 7-9V6Z', dodge: 'M4 8h9a4 4 0 0 1 0 8H9M4 8l3-3M4 8l3 3M14 20h6',
  lock: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9l3 3-3 3-3-3Z', flask: 'M10 3h4M11 3v5l-4 7a4 4 0 0 0 4 6h2a4 4 0 0 0 4-6l-4-7V3M8 15h8', interact: 'M8 12V6a1.5 1.5 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11 6a1.500 1.500 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4-2-6-6l-1-2c1-1 2-1 3 0Z',
  item: 'M20 4 9 15M9 15l-5 5M7 13l4 4', menu: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21c0-5 3-7 7-7s7 2 7 7', pause: 'M8 5v14M16 5v14', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  corte_crescente: 'M5 19C15 19 20 13 19 4c-3 7-8 11-14 15Z', passo_relampago: 'M13 3 6 13h5l-1 8 8-11h-5Z', lanca_arcana: 'M4 20 17 7M13 4l7 0 0 7ZM7 13l4 4', pulso_repulsor: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  passo_sombrio: 'M12 3a8 8 0 1 0 9 9M15 3l6 0 0 6M21 3l-8 8', leque_laminas: 'M12 20V5M12 20 6 7M12 20l6-13M12 20 3 13M12 20l9-7', investida_escudo: 'M9 4 4 6v6c0 4 2 6 5 7 3-1 5-3 5-7V6ZM17 8l4 4-4 4', brado: 'M4 10v4l8 4V6ZM16 9c1 2 1 4 0 6M19 6c3 4 3 8 0 12',
  fio_mana: 'M3 12c4-6 6 6 10 0s5 2 8 0', salto_runa: 'M12 3l7 9-7 9-7-9ZM12 8v8M9 12h6', puxao: 'M4 12h13M9 7l-5 5 5 5M20 7v10', divida: 'M12 21c-5-4-8-7-8-11a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 4-3 7-8 11ZM9 11h6',
  espada_desperta: 'M6 20 17 5l3-1-1 3L8 18ZM4 16l4 4M3 7l3 1M9 3l1 3M20 13l-3-1M15 20l-1-3', contrafluxo: 'M4 9h11a3 3 0 1 0-3-3M4 13h14a3 3 0 1 1-3 3M4 17h7a2 2 0 1 1-2 2', meteoro_menor: 'M9 21a6 6 0 1 1 0-12 6 6 0 0 1 0 12ZM13 10l7-7M10 7l5-5M15 14l6-6', jardim_gelo: 'M12 3v18M4 7l16 10M20 7 4 17M12 7l-3-2M12 7l3-2M12 17l-3 2M12 17l3 2',
  replica: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-5 2-7 6-7 2 0 3 .5 4 1.500M16 6a3 3 0 0 1 0 5M17 13c3 .5 4 3 4 7', nevoa_verde: 'M4 15a4 4 0 0 1 1-8 6 6 0 0 1 11-1 4.500 4.500 0 0 1 2 9ZM7 19h.1M12 20h.1M17 19h.1', terra_firme: 'M12 3v9M8 8l4 4 4-4M3 15h18M6 19l2-4M18 19l-2-4M12 21v-6', luz_roubada: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M12 10v4M10 12h4',
  armadura_runas: 'M12 3 4 7v6c0 4 3 7 8 8 5-1 8-4 8-8V7ZM12 8l3 4-3 4-3-4Z', costura: 'M4 20 15 9M15 9a3 3 0 1 1 3-3M4 12c3-4 5 2 8-1M12 20c3-4 5 1 8-2', mil_luas: 'M8 20c6-1 9-6 8-12-1 5-4 8-8 9ZM4 15c5-1 7-5 6-10-1 4-3 6-6 7ZM13 21c5-1 8-4 8-9-1 3-4 6-7 7', corte_nao_houve: 'M3 12h7M14 12h7M12 4v3M12 17v3M10 14l4-4',
  sol_morto: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5M10 10l4 4M14 10l-4 4', trono_branco: 'M6 21V8l3 3 3-7 3 7 3-3v13M6 16h12', noite_inteira: 'M15 4a8 8 0 1 0 5 12A7 7 0 0 1 15 4ZM18 4v3M21 9h-3', colheita_amarga: 'M12 21V11M12 11C6 11 5 7 5 4c5 0 7 3 7 7ZM12 14c5 0 7-3 7-6-5 0-7 2-7 6Z',
  montanha: 'M2 20 9 6l4 7 2-3 7 10ZM7 10l2 2 2-2', sentenca: 'M12 3v18M5 21h14M12 6 5 8l-2 6h6L7 8M12 6l7-1 2 6h-6l2-6', chuva_espadas: 'M6 3v9M4 10h4M6 12v2M12 7v9M10 14h4M12 16v2M18 4v9M16 11h4M18 13v2M4 21h16', ultima_volta: 'M20 12a8 8 0 1 1-3-6M17 2v4h-4M12 8v8M8 12h8', passive: 'M12 3l2.500 6 6.500.5-5 4 1.500 6.500L12 16.500 6.500 20 8 13.500l-5-4L9.500 9Z',
  dom_faisca: 'M12 21c-4 0-6-3-6-6 0-4 4-5 4-11 4 2 8 6 8 11 0 3-2 6-6 6Z', dom_lobo: 'M4 5l4 3h8l4-3-1 9-7 6-7-6ZM9 12h.1M15 12h.1', dom_relogio: 'M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 9v4l3 2M10 2h4', dom_punho: 'M6 10V7h3V5h3v1h3v1h3v7c0 4-2 6-6 6s-6-3-6-6ZM9 7v5M12 6v6M15 7v5',
  dom_copista: 'M5 4h10v12H5ZM9 20h10V8', dom_gravidade: 'M12 3v11M7 9l5 5 5-5M4 20h16', dom_devolucao: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5M12 9v6M9 12h6',
};
/** Ícones cheios dos comandos de luta: precisam ser lidos de relance, pequenos e por cima da cena. */
const SOLID: Record<string, string> = {
  arma_espada: 'M21 3 20 8 10.400 17.600 6.400 13.600 16 4ZM4.400 12 12 19.600 10.500 21.100 2.900 13.500ZM6.200 16.200 7.800 17.800 4.700 20.900 3.100 19.300Z',
  arma_espadao: 'M21.500 2.500 20.500 9 11.500 18 6 12.500 15 3.500ZM3.900 11 13 20.100 11.500 21.600 2.400 12.500ZM5.700 16.500 7.500 18.300 4.300 21.500 2.500 19.700Z',
  arma_machado: 'M4.600 21.500 2.800 19.700 13.500 9 15.300 10.800ZM10.500 3.500C15 1.500 20.500 3.500 22 10 19 9.500 17 11 16 13.500L10.800 8.300C12 6.800 12 5 10.500 3.500Z',
  arma_adagas: 'M21 3 20.300 7 10 17.300 7 14.300 17 3.700ZM4.500 13.500 10.500 19.500 9 21 3 15ZM3 3 3.700 7 8 11.300 11 8.300 7 3.700ZM19.500 13.500 13.500 19.500 15 21 21 15ZM14 11.700 17 14.300 14 17.300 11.400 14.500Z',
  arma_cajado: 'M4.300 21.700 2.500 19.900 12 10.400 13.800 12.200ZM17 1.500 21.500 7 17 12.500 12.500 7ZM20.500 12.500 21.300 14.700 23.500 15.500 21.300 16.300 20.500 18.500 19.700 16.300 17.500 15.500 19.700 14.700Z',
  arma_foice: 'M6.500 22 4.300 20.800 14.500 3 16.700 4.200ZM15 2.500C8 1.500 3 5 1.500 12 5.500 8 9.500 7 13.500 7.500Z',
  guard: 'M12 2 3.500 5v6.500c0 5.500 3.500 8.700 8.500 10.500 5-1.800 8.500-5 8.500-10.500V5ZM12 5v13.900c3.400-1.500 5.600-3.900 5.600-7.400V7Z',
  dodge: 'M15.500 2.200a2.300 2.300 0 1 0 .01 0ZM8.300 7.400 13.700 7.600 16.800 10.700 20.500 10.700V13L15.900 13 14.300 11.500 12.200 14.200 15.400 16.700 14 22 11.600 21.400 12.500 17.700 9 15.300 7 18.800H2.500V16.500H5.700L10.600 9.700 9.100 9.700 7.200 12.300 5.300 10.900ZM1.500 6H5.500V7.500H1.500ZM.5 9.500H4V11H.5ZM1 13H4.500V14.500H1Z',
  flask: 'M9 2h6v2.500h-1V9l4.600 7.300A3.700 3.700 0 0 1 15.500 22h-7a3.700 3.700 0 0 1-3.100-5.700L10 9V4.500H9ZM11.700 9.600 8.700 14.500h6.600L12.300 9.600Z',
  item: 'M22 2 18.500 12.500 14 14 10 10 11.500 5.500ZM11.700 13.700 10.300 12.300 6 16.600 7.400 18ZM5 16.300a2.700 2.700 0 1 0 .01 0ZM5 18a1 1 0 1 1-.01 0Z',
};
export const Icon = ({ id, size }: { id: string; size?: number }) => SOLID[id] ? <svg class="icon solid" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d={SOLID[id]} /></svg> : (
  <svg class="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={D[id] ?? D.lock} /></svg>
);
