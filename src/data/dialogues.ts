export interface Line { who: string; text: string }
export const LINES: Record<string, Line[]> = {
  firstDeath: [{ who: 'Fia', text: 'Devolvido. Sem multa, desta vez.' }],
  thirdBossDeath: [{ who: 'Fia', text: 'Ele levanta o ombro antes de bater forte. Eu não disse nada.' }],
  cravoIntro: [{ who: 'Cravo', text: 'Ninguém sobe. Eu também não subi.' }],
  cravoDefeat: [{ who: 'Cravo', text: 'Então dava... Dava para subir...' }],
  catracaIntro: [{ who: 'Sóror Catraca', text: 'Cada osso, uma ficha. Cada ficha, uma oração.' }],
  catracaTwo: [{ who: 'Sóror Catraca', text: 'Perdi a conta. Vou começar de novo.' }],
  catracaThree: [{ who: 'Sóror Catraca', text: 'Um. Um. Um. Um.' }],
  catracaDefeat: [{ who: 'Sóror Catraca', text: 'Contei todos. Nenhum tinha o seu nome.' }],
  catracaThird: [{ who: 'Fia', text: 'As rodas dela caem quando a postura quebra. Isso não consta em lugar nenhum.' }],
  portaOsso: [{ who: 'Fia', text: 'Esse Fuso é de uma Roca antiga. Chega perto de uma acesa e vê o que ela faz com você.' }],
  ossuaryArrive: [{ who: 'Fia', text: 'Ossuário dos Contados. Pegue uma senha. A sua é zero.' }],
  zitaArrive: [
    { who: 'Nona Zita', text: 'Mais um que o Poço cuspiu. Senta. A Roda daqui é quebrada, mas é honesta.' },
    { who: 'Nona Zita', text: 'Ela aceita Fichas do Destino e devolve Dons. Eu só varro o chão em volta.' },
  ],
  zita: [{ who: 'Nona Zita', text: 'Sessenta anos olhando essa roda. Ela nunca me olhou de volta.' }],
  bento: [
    { who: 'Bento', text: 'Polia, é? Segura firme. O Elevador Velho sobe se alguém acreditar nele. E se eu trocar o eixo.' },
    { who: 'Bento', text: 'Isso leva tempo. Bate no boneco enquanto espera. Ele não reclama.' },
    { who: 'Bento', text: 'Pronto. Era só a graxa. Pode subir, e se achar Limalha, traz: eu bato a sua arma.' },
  ],
  bentoLift: [{ who: 'Bento', text: 'O elevador sobe até o Ossuário. Não olha para baixo. Nem para cima, aliás.' }],
  bentoAfter: [
    { who: 'Bento', text: 'O Contrapeso! Está quente. Isso não veio de osso nenhum, veio da Fundição.' },
    { who: 'Bento', text: 'Com ele o elevador vai mais alto. Me dá uns dias. Eu já trabalhei lá, preciso lembrar por que saí.' },
  ],
  zitaAfter: [{ who: 'Nona Zita', text: 'A Sóror parou? Estava ouvindo daqui, toda noite, os números. Vou estranhar o silêncio.' }],
  tomeAfter: [{ who: 'Tomé', text: 'Osso, freguês? Eu não compro osso. Tem cliente que reconhece.' }],
  tome: [
    { who: 'Tomé', text: 'Loja fechada, freguês! A mercadoria caiu no Poço. Todo mundo cai no Poço.' },
    { who: 'Tomé', text: 'Se achar faca por aí, usa. Lá embaixo eu cobro, aqui eu só lamento.' },
  ],
  elevatorUp: [{ who: 'Fia', text: 'O cabo aguenta. Para subir, falta o Bento pôr a Polia no lugar. Fale com ele.' }],
};

/** Dicas de sala do Poço e do Ossuário. {ação} vira o botão do controle em uso. */
export const HINTS: Record<string, string> = {
  P1: 'Ande com {move} e olhe com {look}. Itens no chão: {interact}.',
  P2: 'Ataque com {light}. Segure {heavy} para um golpe pesado.',
  P3: 'Ele não viu você. Um golpe pelas costas é crítico.',
  P4: 'Acenda a Roca com {interact}. Ela cura, e os inimigos voltam.',
  P5: 'Esquive com {dodge}. Use {guard} no instante do golpe para aparar.',
  P7: 'Trave a mira com {lock}. Os pilares param os virotes.',
  P9: 'Nem todo morto está morto.',
  O2: 'Ossos derrubados por golpe leve se remontam. Termine com {heavy}, uma técnica ou um crítico.',
  O3: 'A Acólita fortalece os outros. Ela primeiro.',
  O6: 'Os espinhos furam qualquer um. Inimigo também.',
  O9: 'O maço dele vem devagar e pesa. Esquive para o lado do saco.',
  O12: 'As rodas em volta dela caem quando a postura quebra.',
  P11: 'Losango vermelho: não dá para bloquear. Só esquivar.',
};
