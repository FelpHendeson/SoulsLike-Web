export interface PanelText { kind: 'voz' | 'fala' | 'janela'; who?: string; text: string; top?: boolean }
/** Nove painéis. Cada toque mostra o balão seguinte; acabados os balões, passa ao próximo painel. */
export const PANELS: { art: number; text: PanelText[]; sound?: 'snap' | 'fall' | 'cry' }[] = [
  { art: 1, text: [
    { kind: 'voz', text: 'Na minha primeira vida, eu consertava elevadores no turno da madrugada.' },
    { kind: 'voz', text: 'Naquela noite, o chamado dizia só: "barulho estranho no 32º andar".' },
  ] },
  { art: 2, sound: 'snap', text: [{ kind: 'voz', text: 'O barulho era o cabo arrebentando.' }] },
  { art: 3, sound: 'fall', text: [{ kind: 'voz', text: 'Passei anos garantindo que ninguém caísse. Quem caiu fui eu.' }] },
  { art: 4, sound: 'cry', text: [
    { kind: 'voz', text: 'Achei que era o fim. Então ouvi um bebê chorando.' },
    { kind: 'voz', text: 'O bebê era eu.' },
  ] },
  { art: 5, text: [
    { kind: 'voz', text: 'Renasci em Orvane, um mundo de magia e espadas. E eu ainda lembrava da vida de antes.' },
    { kind: 'fala', who: 'Dona Marga, oleira', text: 'Achei no barro, veio do barro. Esta criança fica comigo.' },
  ] },
  { art: 6, text: [
    { kind: 'voz', text: 'Em Orvane, aos 18 anos, a Roda das Almas decide a classe e o ranque de cada pessoa.' },
    { kind: 'fala', who: 'Aurel', text: 'Quando a Roda escolher a gente, vamos subir juntos. Promete?' },
    { kind: 'voz', text: 'Prometi. Aurel e eu crescemos na mesma rua, no mesmo telhado.' },
  ] },
  { art: 7, text: [
    { kind: 'voz', text: 'Quando fizemos 18 anos, Aurel foi primeiro.' },
    { kind: 'janela', text: 'AUREL · CLASSE: SANTO DA ESPADA · RANQUE SSS' },
    { kind: 'voz', text: 'O ranque mais alto que existe. Depois dele, era a minha vez.' },
  ] },
  { art: 8, text: [
    { kind: 'janela', text: 'ERRO. ALMA SEM REGISTRO.', top: true },
    { kind: 'fala', who: 'Cardeal Othon', text: 'Sem classe e sem ranque. Carimbem "Descartado". O próximo.' },
  ] },
  { art: 9, sound: 'fall', text: [
    { kind: 'voz', text: 'Quem a Roda recusa é jogado no Poço, um buraco debaixo da cidade.' },
    { kind: 'fala', who: 'Aurel', text: 'Segura a minha mão!' },
    { kind: 'voz', text: 'Não alcancei. E cair pela segunda vez dói igual.' },
  ] },
];
