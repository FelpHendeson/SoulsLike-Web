import type { Save } from './save';

/** O que fazer agora, em uma frase. Sai só do que o save já guarda. */
export function objective(s: Save): string {
  const w = s.world, f = w.flags, down = (id: string) => w.bossesDown.includes(id);
  if (!s.hero.classId) return 'Escolha uma carta para ganhar uma classe.';
  if (!down('cravo')) return w.lit.includes('poco:P4') ? 'Suba até o alto do Poço e vença Cravo, o carcereiro.' : 'Avance pelo Poço e acenda a primeira Roca, a roda de fiar.';
  if (!f.bento) {
    if (w.level === 'poco') return 'Use o elevador no fundo da sala de Cravo para sair do Poço.';
    return f.zita ? 'Leve a Polia ao Bento, na forja do Patamar.' : 'Conheça o Patamar: fale com a Nona Zita e com o Bento.';
  }
  if (!down('catraca')) return w.lit.includes('ossuario:O1') || w.level === 'ossuario' ? 'Atravesse o Ossuário e vença Sóror Catraca.' : 'Pegue o Elevador Velho, no Patamar, até o Ossuário das Fichas.';
  if (!f.bento_contrapeso) return 'Leve o Contrapeso ao Bento, no Patamar.';
  return 'Você chegou ao fim desta versão. A Fundição vem na próxima.';
}

/** A história até aqui, para quem volta depois de um tempo. */
export function recap(s: Save): string[] {
  const w = s.world, f = w.flags, out = [
    'Você consertava elevadores, caiu de um e renasceu em Orvane, com as memórias da primeira vida.',
    'Aos 18 anos, a Roda das Almas deu o ranque mais alto a Aurel, com quem você cresceu, e recusou você. O Conclave jogou você no Poço.',
    'Você morreu e voltou. Fia, a voz do Sistema, diz que a Roda não achou a sua alma em nenhum registro.',
  ];
  if (w.bossesDown.includes('cravo')) out.push('Você venceu Cravo, que também foi descartado e guardava a saída por uma promessa que ninguém ia cumprir.');
  if (f.zita) out.push('No Patamar, a Nona Zita contou que Aurel desceu para procurar você. Isso faz três anos: foi o tempo que a Roda levou para devolver você.');
  if (f.bento) out.push('Bento consertou o Elevador Velho com a Polia de Cravo.');
  if (w.bossesDown.includes('catraca')) out.push('No Ossuário, Sóror Catraca contava as pessoas que a Roda gasta a cada giro. Você, ela não consegue gastar.');
  if (f.bento_contrapeso) out.push('Bento trabalhava na Fundição, onde as almas são derretidas. É o próximo andar.');
  return out;
}
