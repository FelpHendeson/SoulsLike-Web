// Falas do jogo. Regras: até 140 caracteres por balão, uma ideia por balão e nenhuma palavra que marque o gênero de quem joga.
export interface Choice { say: string; then?: Line[]; /** Depois da resposta, volta à mesma pergunta sem esta opção. */ stay?: boolean }
export interface Line { who: string; text: string; /** Respostas de quem joga. A última é a que o botão de voltar escolhe. */ choices?: Choice[] }
const fia = (text: string): Line => ({ who: 'Fia', text }), zita = (text: string): Line => ({ who: 'Nona Zita', text }), bento = (text: string): Line => ({ who: 'Bento', text }), tome = (text: string): Line => ({ who: 'Tomé', text });
const cravo = (text: string): Line => ({ who: 'Cravo', text }), soror = (text: string): Line => ({ who: 'Sóror Catraca', text });

export const LINES: Record<string, Line[]> = {
  // Acordar no Poço.
  wake: [
    { who: '', text: 'VOCÊ MORREU. A RODA DEVOLVEU A SUA ALMA. MOTIVO: NÃO CONSTA NO CADASTRO.' },
    fia('Oi. Não se assuste. Meu nome é Fia. Sou a voz do Sistema, e só você me ouve.'),
    { ...fia('Você acabou de morrer e voltar. Isso nunca aconteceu com ninguém. Pode perguntar.'), choices: [
      { say: 'Onde eu estou?', stay: true, then: [fia('No fundo do Poço. É aqui que a cidade joga quem a Roda recusa. Chamam essas pessoas de Descartados.')] },
      { say: 'Por que eu voltei?', stay: true, then: [fia('A Roda fica com a alma de quem morre. A sua, ela não achou em lista nenhuma. Então devolveu.')] },
      { say: 'Quero sair daqui.', then: [fia('Então vamos subir. A única saída fica no alto do Poço, atrás de um carcereiro chamado Cravo.')] },
    ] },
    fia('Sem uma classe você não passa nem da primeira sala. A Roda lhe negou uma. Eu, não.'),
    fia('Escolha uma carta. Ela dá a sua classe, a sua arma e um Dom, que é um poder extra.'),
  ],

  // Mortes.
  firstDeath: [fia('Devolvido. A Roda não consegue ficar com você, então você volta na última Roca que acendeu.')],
  firstDeathThreads: [fia('Seus Fios ficaram onde você caiu. Volte lá e recolha. Se morrer antes disso, eles somem.')],
  cravoThird: [fia('Cravo levanta o ombro antes do golpe pesado. Espere o ombro subir e esquive. Eu não disse nada.')],
  catracaThird: [fia('Quebre a postura dela e uma roda de osso cai. Com menos rodas, ela atira menos.')],

  // Chefes.
  cravoIntro: [cravo('Volte. Por esta porta ninguém sobe.'), cravo('Eu a guardo há quarenta anos. Prometeram que o próximo a subir seria eu.')],
  cravoTwo: [cravo('Eu também caí por aquele alçapão! Eu também!')],
  cravoDefeat: [cravo('Então dava para subir... Era só abrir a porta...'), fia('Ele também foi descartado. Ninguém ia vir buscar Cravo. Vamos. O elevador é logo ali.')],
  catracaIntro: [soror('Cada giro da Roda gasta uma pessoa. Os ossos descem para cá, e eu conto.'), soror('Falta um. Falta você. Venha cá, para eu contar direito.')],
  catracaTwo: [soror('Perdi a conta! Vou ter que começar de novo. Do primeiro.')],
  catracaThree: [soror('Um. Um. Um. Não era número. Cada um era alguém.')],
  catracaDefeat: [soror('Contei todos. Nenhum tinha o seu nome. A Roda não consegue gastar você.'), fia('Agora você sabe do que a Roda se alimenta. Leve o Contrapeso ao Bento.')],
  portaOsso: [fia('Esse é o Fuso Rachado. No nível 13, use uma Roca para evoluir a sua classe com ele.')],

  // Primeira Roca.
  firstRoca: [
    fia('Isto é uma Roca. Quando você morrer, é na última Roca acesa que você acorda.'),
    fia('Descansar cura tudo e enche o Cantil. Em troca, os inimigos derrotados se levantam.'),
    fia('Aqui você também gasta Fios para subir de nível. Se der dúvida, abra o Guia na pausa.'),
  ],
  ossuaryArrive: [fia('Ossuário das Fichas. É para cá que vem o que sobra das pessoas que a Roda usa.'), fia('Está ouvindo alguém contar? É Sóror Catraca. A peça de que precisamos está com ela.')],

  // Nona Zita.
  zitaArrive: [
    zita('Mais uma alma que o Poço cuspiu. Senta. Aqui é o Patamar, e daqui ninguém joga ninguém.'),
    zita('Eu sou a Nona Zita. Caí há sessenta anos e fiquei cuidando desta Roda. É quebrada, mas é honesta.'),
    { ...zita('Espera. Esse rosto... Você é quem o cavaleiro procurava.'), choices: [{ say: 'Que cavaleiro?', then: [
      zita('Um de armadura branca, chamado Aurel. Desceu numa corda e revirou o Poço inteiro atrás de você.'),
      zita('Não achou nem o corpo. Subiu sem dizer uma palavra. Faz três anos.'),
    ] }] },
    { ...zita('Que foi? Perdeu a cor.'), choices: [
      { say: 'Três anos? Eu caí hoje.', then: [fia('Eu ia contar. A Roda demorou para devolver você. Três anos, dois meses e nove dias.')] },
      { say: 'Fia, você sabia disso?', then: [fia('Sabia. Três anos, dois meses e nove dias. Eu estava esperando uma hora boa. Não achei.')] },
    ] },
    zita('Com quem você está falando? Deixa. Aqui todo mundo fala com alguém.'),
    zita('Se achar uma Ficha do Destino, traz: cada uma vale um giro na minha Roda. E fala com o Bento, na forja.'),
  ],
  zitaAfter: [
    zita('A Sóror parou. Toda noite eu dormia ouvindo os números. Vou estranhar o silêncio.'),
    { ...zita('Agora você sabe: a Roda lá de cima gasta gente para girar.'), choices: [
      { say: 'Então por que ela me devolve?', then: [zita('Porque o seu nome não é deste mundo. Ela não engole o que não conhece.')] },
      { say: 'E a sua Roda, gasta gente também?', then: [zita('A minha está quebrada, justamente nessa parte. Por isso jogaram fora. Por isso eu cuido.')] },
    ] },
    zita('O seu cavaleiro é ranque SSS. Um dia ele vai perguntar quanto custou. Era bom você estar perto.'),
  ],

  // Bento.
  bento: [
    bento('Então foi você que passou pelo Cravo. Quarenta anos naquela porta. Coitado.'),
    { ...bento('Eu sou o Bento, ferreiro. E isso aí é uma polia! É a peça que faltava no Elevador Velho.'), choices: [
      { say: 'Eu consertava elevadores.', then: [bento('Consertava? Então segura o cabo e me avisa se eu fizer besteira.')] },
      { say: 'Dá para subir com ela?', then: [bento('Dá para subir um andar. É um a mais do que ontem. Segura o cabo aqui.')] },
    ] },
    bento('...Pronto. Agora ele chega ao Ossuário das Fichas. Para ir além, falta outra peça, e ela está lá.'),
    bento('Se achar Limalha Fosca, traz para mim. Com ela e alguns Fios, eu melhoro a sua arma.'),
  ],
  bentoLift: [bento('O elevador está pronto, na sala ao lado da Roca grande. Antes de subir, deixa eu ver essa arma.')],
  bentoAfter: [
    bento('O Contrapeso! Com ele o elevador chega à Fundição das Almas.'),
    { ...bento('Está quente ainda. Eu conheço esse calor. Eu trabalhei lá.'), choices: [
      { say: 'O que fazem na Fundição?', then: [bento('Derretem almas para a Roda girar. Os ossos que a Sóror contava saíram de lá.')] },
      { say: 'Por que você saiu?', then: [bento('Um dia eu li um nome numa fôrma. Perguntei de quem era. No dia seguinte, me jogaram no Poço.')] },
    ] },
    bento('Eu fazia as fôrmas. Durante anos. Me dá uns dias para montar a peça e criar coragem.'),
  ],

  // Tomé.
  tome: [
    tome('Olha a freguesia nova! Loja do Tomé, a melhor do Patamar. E a única.'),
    tome('Só não vendo o que está na estante: é de gente que prometeu voltar para buscar.'),
    tome('A mercadoria mesmo caiu no Poço, e eu caí junto. Volta outro dia que eu invento um desconto.'),
  ],
  tomeAfter: [tome('Você passou pela Sóror? Então me diz: o meu nome estava naquela conta?'), tome('...Não, não diz. Leva o silêncio de graça.')],

  elevatorUp: [fia('Para subir, falta uma peça. Leve a Polia ao Bento, na forja aqui do Patamar.')],
};

/** Conversa livre: perguntas que voltam à mesma lista até a pessoa se despedir. */
export function chat(npc: 'zita' | 'bento' | 'tome', at: { catraca: boolean; zita: boolean }): Line[] {
  if (npc === 'zita') return [{ ...zita(at.catraca ? 'Sem os números, dá até para ouvir a Roda ranger. O que foi?' : 'Voltou. A Roda e eu continuamos no mesmo lugar. O que foi?'), choices: [
    { say: 'O que é um Dom?', stay: true, then: [zita('Um poder que não depende da sua classe. Você pode juntar vários, mas usa um por vez. Troque no menu Personagem.')] },
    { say: 'De onde vêm as Fichas?', stay: true, then: [zita('Cada Ficha era o giro de alguém que morreu antes de usar. Então usa bem.')] },
    { say: 'Quem manda na Roda de cima?', stay: true, then: [zita('O Conclave. O Cardeal Othon jura que ela escolhe sozinha. Eu já vi lixarem os dentes dela.')] },
    { say: 'Até logo.' },
  ] }];
  if (npc === 'bento') return [{ ...bento('Fala. Eu escuto enquanto o ferro esquenta.'), choices: [
    ...(at.catraca ? [{ say: 'Quando o elevador sobe de novo?', stay: true, then: [bento('Quando eu acabar de montar o Contrapeso. A Fundição não vai a lugar nenhum.')] }]
      : [{ say: 'O que tem no Ossuário?', stay: true, then: [bento('Ossos, e uma freira que conta os ossos. De quem eles são, é melhor você ver do que eu contar.')] }]),
    { say: 'Alguma dica para lutar?', stay: true, then: [bento('Esqueleto que cai com golpe leve levanta de novo. Termina com o pesado. Vale para ferro também.')] },
    { say: 'Como você veio parar aqui?', stay: true, then: [bento('Tirei ranque C e me deram um martelo. Anos depois fiz uma pergunta errada, e me deram o alçapão.')] },
    { say: 'Vamos à forja.' },
  ] }];
  return [{ ...tome('Freguesia que volta é freguesia fiel! Em que posso não ajudar?'), choices: [
    { say: 'Para que serve esse boneco?', stay: true, then: [tome('Para bater! Ele não reclama e não revida. Bom para testar arma e técnica nova.')] },
    ...(at.zita ? [{ say: 'Você viu o cavaleiro de armadura branca?', stay: true, then: [tome('Vi. Comprou a minha corda mais comprida. Pagou o dobro e não quis troco.'), tome('Quem desce num buraco com tanta corda pretende voltar com mais alguém.')] }] : []),
    { say: 'Até logo.' },
  ] }];
}

/** O que Fia diz na primeira Roca depois de cada Lembrança achada. */
export const MEMORY_TALKS: Record<string, Line[]> = {
  cracha: [
    fia('Esse crachá que você achou não é de Orvane. É da sua primeira vida.'),
    fia('Eu não sei como ele veio parar no Poço. E eu deveria saber. Isso me incomoda.'),
  ],
  chave_fenda: [
    fia('Vi como você segurou essa chave de fenda. As suas mãos lembraram antes de você.'),
    fia('Guarde bem. A gente começa a esquecer pelas coisas pequenas. Sei do que estou falando.'),
  ],
  bilhete: [
    { ...fia('Quem escreve "não some" já esperou alguém acordado. Também me esperavam, faz muito tempo.'), choices: [
      { say: 'Fia, você já foi gente?', then: [fia('O Sistema não tem registro dessa pergunta.'), fia('...Descanse. Eu fico de olho.')] },
      { say: 'Quem esperava você?', then: [fia('Não lembro o nome. Lembro que a luz ficava acesa.'), fia('Esqueça. Descanse. Eu fico de olho.')] },
    ] },
  ],
  fone: [
    fia('Um fone com um lado só. O outro ficou com alguém que você ainda não lembra quem é.'),
    fia('Será que toca a mesma música nos dois? Pergunta sem função. Desconsidere.'),
  ],
};

/** Dicas de sala do Poço e do Ossuário. {ação} vira o botão do controle em uso. */
export const HINTS: Record<string, string> = {
  P1: 'Andar: {move}. Girar a câmera: {look}. Pegar itens do chão: {interact}.',
  P2: 'Atacar: {light}. Golpe pesado, mais lento e mais forte: {heavy}. Treine no barril.',
  P3: 'Este inimigo está de costas. Chegue por trás e ataque: golpe pelas costas causa muito mais dano.',
  P4: 'A roda de fiar é uma Roca, seu ponto de descanso. Para acender: {interact}.',
  P5: 'Esquivar: {dodge}. Defender: {guard}.',
  P6: 'Usar técnica: {skill1} ou {skill2}. Gasta a barra de Mana ou de Aura.',
  P7: 'Besteiros atiram de longe. Use os pilares para se proteger. Travar a mira: {lock}.',
  P8: 'Curar com o Cantil: {flask}. Beber leva um instante, então se afaste do inimigo antes.',
  P9: 'Alguns corpos no chão estão fingindo. Ataque antes que se levantem.',
  P10: 'A grade desta sala abre um atalho de volta à primeira Roca.',
  P11: 'Defender no instante exato do golpe apara e desequilibra o inimigo. Com losango vermelho não dá para defender: esquive.',
  O2: 'Esqueleto derrubado com golpe leve se levanta. Termine com golpe pesado, técnica ou crítico. Pesado: {heavy}.',
  O3: 'A Acólita fica atrás e fortalece os outros. Derrube ela primeiro.',
  O6: 'Os espinhos sobem em ritmo fixo e ferem qualquer um. Dá para atrair inimigos até eles.',
  O9: 'Os golpes do Porta-Osso são lentos e pesados. Esquive para o lado do saco que ele carrega.',
  O10: 'A grade desta sala abre um atalho de volta ao começo do Ossuário.',
  O12: 'As rodas de osso atiram junto com a chefe. Quebre a postura dela, a barra fina, para derrubar uma.',
};
/** O que Fia comenta ao entrar em algumas salas, só na primeira vez. */
export const ROOM_LINES: Record<string, Line[]> = {
  P6: [fia('Olhe lá no alto. Aquela porta é a única saída, e quem a guarda é Cravo.')],
  P8: [fia('São dois caminhos. Um desce de volta à primeira Roca. O outro leva até Cravo.')],
  P11: [fia('Essas marcas na grade são de unha. Muita gente chegou até aqui e não passou.')],
  P13: [fia('Esta cela não está em mapa nenhum. Alguém se escondeu aqui por muito tempo.')],
  O5: [fia('Isto era uma capela. Rezavam pela Roda. Pelos mortos, ninguém.')],
  O7: [fia('Aqui separam os ossos por ranque. Nem depois de morrer a fila acaba.')],
  O12: [fia('Cada nome nesta parede foi uma pessoa. A Roda gastou todas elas.')],
  O14: [fia('O arquivo. Se existisse um registro seu, estaria aqui. Não está. Eu já procurei.')],
};
