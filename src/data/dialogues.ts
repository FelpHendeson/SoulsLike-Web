export interface Line { who: string; text: string }
export const LINES: Record<string, Line[]> = {
  firstDeath: [{ who: 'Fia', text: 'Devolvido. Sem multa, desta vez.' }],
  thirdBossDeath: [{ who: 'Fia', text: 'Ele levanta o ombro antes de bater forte. Eu não disse nada.' }],
  cravoIntro: [{ who: 'Cravo', text: 'Ninguém sobe. Eu também não subi.' }],
  cravoDefeat: [{ who: 'Cravo', text: 'Então dava... Dava para subir...' }],
  zitaArrive: [
    { who: 'Nona Zita', text: 'Mais um que o Poço cuspiu. Senta. A Roda daqui é quebrada, mas é honesta.' },
    { who: 'Nona Zita', text: 'Ela aceita Fichas do Destino e devolve Dons. Eu só varro o chão em volta.' },
  ],
  zita: [{ who: 'Nona Zita', text: 'Sessenta anos olhando essa roda. Ela nunca me olhou de volta.' }],
  bento: [
    { who: 'Bento', text: 'Polia, é? Segura firme. O Elevador Velho sobe se alguém acreditar nele. E se eu trocar o eixo.' },
    { who: 'Bento', text: 'Isso leva tempo. Bate no boneco enquanto espera. Ele não reclama.' },
  ],
  tome: [
    { who: 'Tomé', text: 'Loja fechada, freguês! A mercadoria caiu no Poço. Todo mundo cai no Poço.' },
    { who: 'Tomé', text: 'Se achar faca por aí, usa. Lá embaixo eu cobro, aqui eu só lamento.' },
  ],
  elevatorUp: [{ who: 'Fia', text: 'O cabo aguenta. Faltam o eixo e a coragem do Bento. Por enquanto, só desce.' }],
};

/** Dicas de sala do Poço. {ação} vira o botão do controle em uso. */
export const HINTS: Record<string, string> = {
  P1: 'Ande com {move} e olhe com {look}. Itens no chão: {interact}.',
  P2: 'Ataque com {light}. Segure {heavy} para um golpe pesado.',
  P3: 'Ele não viu você. Um golpe pelas costas é crítico.',
  P4: 'Acenda a Roca com {interact}. Ela cura, e os inimigos voltam.',
  P5: 'Esquive com {dodge}. Aperte {guard} no instante do golpe para aparar.',
  P7: 'Trave a mira com {lock}. Os pilares param os virotes.',
  P9: 'Nem todo morto está morto.',
  P11: 'Losango vermelho: não dá para bloquear. Só esquivar.',
};
