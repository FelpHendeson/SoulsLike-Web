/** Verbetes do Guia, aberto pela pausa: o que cada palavra do jogo quer dizer. */
export const GUIDE: { title: string; items: [string, string][] }[] = [
  { title: 'O básico', items: [
    ['Fios', 'A moeda do jogo. Inimigos derrotados dão Fios. Servem para subir de nível em uma Roca e para forjar armas.'],
    ['Roca', 'A roda de fiar acesa. Descansar nela cura tudo, enche o Cantil e traz os inimigos de volta. Ao morrer, você acorda na última em que descansou.'],
    ['Meada', 'Os Fios que você deixa no lugar onde morre. Volte e recolha. Se morrer antes, eles se perdem.'],
    ['Cantil de Seiva', 'Sua cura. Enche ao descansar. Cada Gota de Seiva que você acha dá uma carga a mais.'],
    ['Aura e Mana', 'A energia das técnicas. Aura volta quando você acerta golpes. Mana também volta sozinha, devagar.'],
  ] },
  { title: 'Luta', items: [
    ['Dano 100%', 'O dano de um golpe leve comum. Uma técnica de 200% causa o dobro disso.'],
    ['Fôlego', 'A barra gasta ao atacar, esquivar e defender. Volta sozinha quando você para.'],
    ['Postura', 'O equilíbrio do inimigo. Quando a barra enche, ele fica atordoado e aberto a um golpe crítico.'],
    ['Aparo', 'Defender no instante exato do golpe. Anula o dano e enche muito a postura do inimigo.'],
    ['Golpe crítico', 'Golpe pelas costas de quem não viu você, ou em inimigo atordoado. Causa muito mais dano.'],
    ['Losango vermelho', 'Aviso de golpe que não dá para defender. Só esquivar.'],
  ] },
  { title: 'Efeitos', items: [
    ['Como funcionam', 'Golpes acumulam pontos do efeito no inimigo. Em 100 pontos, o efeito começa.'],
    ['Queimadura', 'O inimigo perde vida por 5 segundos.'],
    ['Veneno', 'O inimigo perde vida devagar, por 12 segundos.'],
    ['Gelo', 'O inimigo fica 30% mais lento por 6 segundos. O próximo golpe pesado causa 25% a mais.'],
    ['Corte de Fio', 'O golpe seguinte causa um dano extra grande.'],
  ] },
  { title: 'Itens e poderes', items: [
    ['Classe', 'Seu jeito de lutar. Dá duas técnicas e uma habilidade que funciona sozinha.'],
    ['Dom', 'Poder extra que não depende da classe. Só um fica ativo por vez.'],
    ['Ficha do Destino', 'Vale um giro na Roda da Nona Zita, que dá um Dom. Vem de baús e chefes.'],
    ['Carretel', 'Acessório com um bônus. Você usa até dois.'],
    ['Limalha Fosca', 'Metal que o Bento usa para melhorar armas.'],
    ['Fuso', 'Peça que permite evoluir a classe em uma Roca, quando você tem o nível pedido.'],
    ['Lembrança', 'Objeto da sua primeira vida. Depois de achar uma, descanse em uma Roca para conversar com Fia.'],
  ] },
];
