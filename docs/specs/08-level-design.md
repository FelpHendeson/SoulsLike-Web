# 08. Level design: refúgio e quatro zonas

## Como ler os mapas

- `rect` é `[x, z, largura, profundidade]` em **ladrilhos de 4 m**, a mesma medida das peças de chão e parede do pacote de masmorra.
- `y` é a altura do piso em metros. `ramp` é `[altura inicial, altura final]`, do lado da porta que aparece primeiro na lista até o outro.
- Salas vizinhas compartilham uma borda. A porta fica no meio do trecho compartilhado, com vão de 4 m.
- Tipos de porta: `livre`; `atalho`, que abre só pelo lado da primeira sala e fica aberto; `chave`; `segredo`, parede falsa com rachadura visível que cede a um golpe; `chefe`, névoa que fecha durante a luta.
- As quatro plantas abaixo foram conferidas por script: nenhuma sala se sobrepõe, toda porta liga salas encostadas e de altura compatível, e todas as salas são alcançáveis.

Em `enemies`, um ID simples é inimigo comum; o prefixo `ELITE` ou `CHEFE` antes do ID aponta para as tabelas de elites e chefes da página 07.

Copie cada bloco para `src/data/levels/` como está. Os itens das tabelas de sala viram um arquivo próprio, `src/data/loot.ts`, com o ID da sala como chave.

## Princípios

1. **Uma Roca por zona e um atalho que volta a ela.** O caminho da Roca ao chefe, com o atalho aberto, tem no máximo 60 segundos.
2. **Ensinar, testar, torcer.** Na primeira aparição, cada tipo de inimigo fica separado dos outros o bastante para ser enfrentado sozinho.
3. **Ver antes de chegar.** Do começo de cada zona dá para ver o destino: uma luz, um sino, a Roda.
4. **Luz é guia.** O caminho principal tem luz quente; segredo tem luz fria e fraca.
5. **Sem queda gratuita.** Passarelas têm mureta. Só há abismo onde a sala diz.
6. **Entrada segura.** Nenhum inimigo a menos de 6 m da porta de entrada, exceto a emboscada marcada.

Posicionamento padrão: corpo a corpo no terço central, à distância no terço oposto à entrada, sempre a 2 m ou mais das paredes e 3 m entre si.

## Refúgio: o Patamar

Uma casa de máquinas antiga, parada entre o Poço e a cidade. No centro, o **Elevador Velho**. É a piada e o coração do jogo: quem consertava elevadores conserta mais um. Cada chefe derrotado dá uma peça, e cada peça alcança o andar seguinte.

```json
{
  "id": "patamar", "spawn": "H1", "boss": null,
  "rooms": {
    "H1": {"rect": [0, 0, 6, 6], "y": 0, "enemies": []},
    "H2": {"rect": [6, 1, 3, 3], "y": 0, "enemies": []},
    "H3": {"rect": [-3, 1, 3, 3], "y": 0, "enemies": []},
    "H4": {"rect": [2, -2, 2, 2], "y": 0, "enemies": []},
    "H5": {"rect": [1, 6, 4, 2], "y": 0, "enemies": []}
  },
  "doors": [
    ["H1", "H2", "livre"], ["H1", "H3", "livre"], ["H1", "H4", "livre"], ["H1", "H5", "livre"]
  ]
}
```

| Sala | Conteúdo |
| --- | --- |
| H1 | Roca grande, mesa comum, NPCs que mudam de lugar e fala depois de cada chefe |
| H2 | Forja do Bento |
| H3 | A Roda quebrada e Nona Zita |
| H4 | Elevador Velho: escolha do andar |
| H5 | Loja do Tomé e boneco de treino com leitura de dano |

Peças: Polia (Cravo) leva ao Ossuário; Contrapeso (Catraca), à Fundição; Motor (Bigorna), à Névoa; Cabos Novos (Bruma), à Academia; Chave Mestra (Valência), à Catedral e ao Norte. Névoa, Academia e Norte estão na página 15. De qualquer Roca também se viaja para outra já acesa.

## Zona 1: Poço dos Descartados

**Fantasia:** acordar no lixo e provar que respira. **Paleta:** azul-esverdeado, lamparinas âmbar. **Ensina:** andar, esquivar, aparar, atalho. **Duração:** 20 a 30 min.

```json
{
  "id": "poco", "spawn": "P1", "boss": "P12",
  "rooms": {
    "P1": {"rect": [0, 0, 4, 3], "y": 0, "enemies": []},
    "P2": {"rect": [4, 1, 3, 1], "y": 0, "enemies": []},
    "P3": {"rect": [7, 0, 4, 3], "y": 0, "enemies": ["colono"]},
    "P4": {"rect": [7, 3, 2, 2], "y": 0, "enemies": []},
    "P5": {"rect": [11, 0, 3, 5], "y": 0, "enemies": ["colono", "colono", "guarda"]},
    "P6": {"rect": [14, 3, 3, 1], "ramp": [0, 4], "enemies": []},
    "P7": {"rect": [17, 1, 3, 5], "y": 4, "enemies": ["besteiro", "colono", "besteiro"]},
    "P8": {"rect": [17, 6, 3, 2], "y": 4, "enemies": ["guarda", "colono"]},
    "P9": {"rect": [10, 6, 7, 1], "ramp": [4, 0], "enemies": ["colono", "colono"]},
    "P10": {"rect": [7, 5, 3, 2], "y": 0, "enemies": []},
    "P11": {"rect": [17, 8, 3, 1], "y": 4, "enemies": []},
    "P12": {"rect": [15, 9, 7, 6], "y": 4, "enemies": ["CHEFE cravo"]},
    "P13": {"rect": [0, 3, 3, 2], "y": 0, "enemies": ["guarda"]}
  },
  "doors": [
    ["P1", "P2", "livre"],
    ["P2", "P3", "livre"],
    ["P3", "P4", "livre"],
    ["P3", "P5", "livre"],
    ["P5", "P6", "livre"],
    ["P6", "P7", "livre"],
    ["P7", "P8", "livre"],
    ["P8", "P9", "livre"],
    ["P9", "P10", "livre"],
    ["P10", "P4", "atalho"],
    ["P8", "P11", "livre"],
    ["P11", "P12", "chefe"],
    ["P1", "P13", "segredo"]
  ]
}
```

| Sala | Lugar e intenção | Itens |
| --- | --- | --- |
| P1 | Monte dos Descartados: luz do alçapão lá em cima, bem longe. Ensina a mover e olhar | 2 Facas |
| P2 | Corredor estreito. Ensina a atacar em um barril | – |
| P3 | Primeira luta, um só inimigo de costas. Ensina o golpe crítico | 1 Limalha Fosca |
| P4 | **Roca.** A grade para P10 está visível e trancada | – |
| P5 | Galeria dos Grilhões. Guarda ao fundo ensina o aparo | Carretel Vermelho |
| P6 | Rampa; aparece a porta de Cravo ao longe | – |
| P7 | Passarela com besteiros; pilares servem de cobertura | **Baú: 1 Ficha,** 1 Limalha Fosca |
| P8 | Sala do guarda. Bifurca entre atalho e chefe | Couro de Guarda, 1 Limalha Fosca |
| P9 | Descida com 2 colonos fingindo de mortos | Gota de Seiva, Lembrança: Chave de fenda |
| P10 | Alavanca do atalho | – |
| P11 | Antessala: grades com marcas de unha | – |
| P12 | Arena de Cravo. Ao vencer: Roca e elevador para o refúgio | 3 Fichas, Polia, Tranca de Cravo |
| P13 | Cela esquecida, atrás da parede rachada | **Baú: 1 Ficha,** Badalo, 1 Limalha Fosca, Lembrança: Crachá |

## Zona 2: Ossuário das Fichas

**Fantasia:** um cemitério organizado como repartição. **Paleta:** osso, verde-musgo, velas. **Ensina:** prioridade de alvo e finalizar quem remonta. **Duração:** 30 a 40 min.

```json
{
  "id": "ossuario", "spawn": "O1", "boss": "O11",
  "rooms": {
    "O1": {"rect": [0, 0, 3, 3], "y": 0, "enemies": []},
    "O2": {"rect": [3, 0, 6, 3], "y": 0, "enemies": ["ossario", "ossario", "ossario"]},
    "O3": {"rect": [9, 0, 5, 5], "y": 0, "enemies": ["ossario", "lanceiro", "acolita"]},
    "O4": {"rect": [14, 1, 4, 1], "ramp": [0, -4], "enemies": []},
    "O5": {"rect": [18, 0, 5, 4], "y": -4, "enemies": ["ossario", "ossario", "acolita", "lanceiro"]},
    "O6": {"rect": [19, 4, 2, 5], "y": -4, "enemies": ["ossario", "ossario"]},
    "O7": {"rect": [16, 9, 6, 4], "y": -4, "enemies": ["lanceiro", "lanceiro", "acolita", "ossario"]},
    "O8": {"rect": [12, 10, 4, 1], "ramp": [-4, 0], "enemies": []},
    "O9": {"rect": [9, 8, 3, 4], "y": 0, "enemies": ["ELITE porta-osso"]},
    "O10": {"rect": [9, 5, 2, 3], "y": 0, "enemies": []},
    "O11": {"rect": [0, 9, 7, 7], "y": 0, "enemies": ["CHEFE catraca"]},
    "O12": {"rect": [7, 10, 2, 1], "y": 0, "enemies": []},
    "O13": {"rect": [23, 1, 3, 2], "y": -4, "enemies": ["lanceiro", "acolita"]},
    "O14": {"rect": [3, 3, 3, 2], "y": 0, "enemies": ["ossario", "ossario"]}
  },
  "doors": [
    ["O1", "O2", "livre"],
    ["O2", "O3", "livre"],
    ["O3", "O4", "livre"],
    ["O4", "O5", "livre"],
    ["O5", "O6", "livre"],
    ["O6", "O7", "livre"],
    ["O7", "O8", "livre"],
    ["O8", "O9", "livre"],
    ["O9", "O10", "livre"],
    ["O10", "O3", "atalho"],
    ["O9", "O12", "livre"],
    ["O12", "O11", "chefe"],
    ["O5", "O13", "segredo"],
    ["O2", "O14", "chave"]
  ]
}
```

| Sala | Lugar e intenção | Itens |
| --- | --- | --- |
| O1 | **Roca.** Balcão de atendimento com senha 000 | – |
| O2 | Nave dos Nichos: um ossário de pé, dois que se montam quando o jogador passa da metade | 1 Limalha Fosca |
| O3 | Poço Central: vê-se a arena por uma janela. Primeira acólita, atrás do lanceiro | Carretel de Ferro |
| O4 | Descida | – |
| O5 | Capela Afundada, colunas para quebrar a visão da acólita | Gota de Seiva |
| O6 | Corredor dos Fusos: 3 placas de espinhos, ciclo de 2 s, 30% da vida | Chave do Arquivo, para O14 |
| O7 | Sala da Contagem: a luta mais difícil da zona, com espaço | **Baú: 1 Ficha,** Manto de Cinzas |
| O8 | Subida silenciosa | 1 Limalha Fosca |
| O9 | Porta-Osso | Fuso Rachado, Fêmur Longo, Colete de Costelas, 1 Ficha |
| O10 | Alavanca do atalho para O3 | – |
| O11 | Arena de Catraca. Ao vencer: Roca | 3 Fichas, Contrapeso |
| O12 | Antessala: paredes de fichas com nomes | – |
| O13 | Nicho atrás da parede rachada | Carretel do Gume, Agulhas de Nona, 2 Limalhas Foscas, Lembrança: Bilhete |
| O14 | Arquivo, emboscada anunciada por ossos no chão | **Baú: 1 Ficha,** Rosário de Fichas, Gota de Seiva, Lembrança: Fone |

## Zona 3: Fundição das Almas

**Fantasia:** a fábrica por trás do milagre. **Paleta:** ferro negro, laranja, fumaça roxa. **Ensina:** espaço, perigo no chão e punição. **Duração:** 35 a 45 min.

```json
{
  "id": "fundicao", "spawn": "F1", "boss": "F12",
  "rooms": {
    "F1": {"rect": [0, 0, 3, 3], "y": 0, "enemies": []},
    "F2": {"rect": [3, 1, 4, 1], "ramp": [0, 4], "enemies": []},
    "F3": {"rect": [7, 0, 6, 4], "y": 4, "enemies": ["forjado", "forjado", "fagulha", "fagulha"]},
    "F4": {"rect": [13, 1, 5, 2], "y": 4, "enemies": ["fagulha", "fagulha", "fagulha"]},
    "F5": {"rect": [18, 0, 5, 5], "y": 4, "enemies": ["forjado", "capataz", "fagulha", "fagulha"]},
    "F6": {"rect": [20, 5, 1, 4], "ramp": [4, 8], "enemies": []},
    "F7": {"rect": [18, 9, 5, 3], "y": 8, "enemies": ["forjado", "capataz"]},
    "F8": {"rect": [11, 10, 7, 1], "y": 8, "enemies": ["fagulha", "fagulha", "forjado"]},
    "F9": {"rect": [7, 8, 4, 5], "y": 8, "enemies": ["ELITE mestre-malho"]},
    "F10": {"rect": [8, 4, 1, 4], "ramp": [8, 4], "enemies": []},
    "F11": {"rect": [5, 10, 2, 1], "y": 8, "enemies": []},
    "F12": {"rect": [-3, 7, 8, 8], "y": 8, "enemies": ["CHEFE bigorna"]},
    "F13": {"rect": [23, 10, 3, 3], "y": 8, "enemies": ["capataz", "capataz"]},
    "F14": {"rect": [13, 3, 3, 3], "y": 4, "enemies": ["forjado", "fagulha", "fagulha"]}
  },
  "doors": [
    ["F1", "F2", "livre"],
    ["F2", "F3", "livre"],
    ["F3", "F4", "livre"],
    ["F4", "F5", "livre"],
    ["F5", "F6", "livre"],
    ["F6", "F7", "livre"],
    ["F7", "F8", "livre"],
    ["F8", "F9", "livre"],
    ["F9", "F10", "livre"],
    ["F10", "F3", "atalho"],
    ["F9", "F11", "livre"],
    ["F11", "F12", "chefe"],
    ["F7", "F13", "segredo"],
    ["F4", "F14", "chave"]
  ]
}
```

| Sala | Lugar e intenção | Itens |
| --- | --- | --- |
| F1 | **Roca.** Janela mostra a Bigorna andando ao longe | – |
| F2 | Rampa com esteira parada | – |
| F3 | Pátio das Fôrmas: fagulhas ensinam a explodir inimigos entre si | 2 Limalhas Vivas |
| F4 | Ponte sobre lava, com mureta e um trecho aberto | – |
| F5 | Sala da Conta, *mil para um*. Primeiro capataz | **Baú: 1 Ficha,** Avental de Forja |
| F6 | Subida pela chaminé | – |
| F7 | Mezanino: jatos de vapor em ciclo de 3 s | Carretel da Brasa, 2 Limalhas Vivas |
| F8 | Passarela estreita | Chave da Têmpera, para F14; Gota de Seiva |
| F9 | Mestre-Malho | Pavio e Cera, 1 Ficha, 2 Limalhas Vivas |
| F10 | Alavanca do atalho para F3 | – |
| F11 | Antessala: a batida da forja marca o ritmo do chefe | – |
| F12 | Arena da Bigorna. Ao vencer: Roca | 3 Fichas, Motor, Fuso Incandescente, Meia Bigorna |
| F13 | Refeitório atrás da parede rachada | **Baú: 1 Ficha,** Trilho de Elevador, Carretel da Calma, Lembrança: Marmita |
| F14 | Sala de Têmpera | Seda de Penumbra, 2 Limalhas Vivas, Lembrança: Botão |

## Zona final: Catedral da Roda

**Fantasia:** chegar ao topo e não gostar do que há lá. **Paleta:** branco, ouro, vermelho de vitral, sombras azuis. **Ensina:** nada; cobra tudo. **Duração:** 45 a 60 min.

```json
{
  "id": "catedral", "spawn": "C1", "boss": "C12",
  "rooms": {
    "C1": {"rect": [0, 0, 4, 3], "y": 0, "enemies": []},
    "C2": {"rect": [4, 0, 8, 3], "y": 0, "enemies": ["inquisidor", "sorteado", "sorteado"]},
    "C3": {"rect": [12, 0, 4, 8], "y": 0, "enemies": ["inquisidor", "inquisidor", "corista"]},
    "C4": {"rect": [16, 3, 4, 1], "ramp": [0, 8], "enemies": []},
    "C5": {"rect": [20, 1, 4, 5], "y": 8, "enemies": ["corista", "corista", "inquisidor"]},
    "C6": {"rect": [20, 6, 3, 6], "y": 8, "enemies": ["sorteado", "sorteado", "sorteado"]},
    "C7": {"rect": [14, 9, 6, 3], "y": 8, "enemies": ["inquisidor", "corista", "sorteado"]},
    "C8": {"rect": [13, 8, 1, 4], "ramp": [8, 0], "enemies": []},
    "C9": {"rect": [8, 9, 5, 3], "y": 0, "enemies": ["ELITE cardeal"]},
    "C10": {"rect": [5, 3, 2, 6], "y": 0, "enemies": ["sorteado"]},
    "C11": {"rect": [5, 9, 3, 2], "y": 0, "enemies": []},
    "C12": {"rect": [-3, 8, 8, 7], "y": 0, "enemies": ["CHEFE aurel"]},
    "C13": {"rect": [24, 2, 3, 3], "y": 8, "enemies": ["ELITE sorteado-s"]},
    "C14": {"rect": [-3, 15, 8, 8], "y": 0, "enemies": ["CHEFE ilyra"]}
  },
  "doors": [
    ["C1", "C2", "livre"],
    ["C2", "C3", "livre"],
    ["C3", "C4", "livre"],
    ["C4", "C5", "livre"],
    ["C5", "C6", "livre"],
    ["C6", "C7", "livre"],
    ["C7", "C8", "livre"],
    ["C8", "C9", "livre"],
    ["C9", "C11", "livre"],
    ["C11", "C10", "livre"],
    ["C10", "C2", "atalho"],
    ["C11", "C12", "chefe"],
    ["C5", "C13", "segredo"],
    ["C12", "C14", "chefe"]
  ]
}
```

| Sala | Lugar e intenção | Itens |
| --- | --- | --- |
| C1 | **Roca.** O alçapão por onde você caiu está no meio do chão | – |
| C2 | Nave: primeiro Sorteado, que luta como você | Carretel da Ganância |
| C3 | Transepto alto: a sombra da Roda gira no piso | **Baú: 1 Ficha,** 2 Limalhas Estelares, Sino Sem Badalo |
| C4 | Escadaria | – |
| C5 | Coro: dois feixes que se cruzam, com colunas para cobertura | Placas do Conclave |
| C6 | Dormitório dos Sorteados: um por vez, a não ser que se corra | Carretel do Último, Quebra-Vitral |
| C7 | Tribuna sobre a nave | Vitral, Gota de Seiva |
| C8 | Descida | – |
| C9 | Cardeal Othon | Eixo Partido, Sinos Mudos, 1 Ficha, 2 Limalhas Estelares |
| C10 | Sacristia e alavanca do atalho para C2 | Véu da Fiandeira, Lembrança: Cabo partido |
| C11 | Antessala: o desenho do telhado, feito por Aurel criança | – |
| C12 | Arena de Aurel. Ao vencer: Roca, porta para C14 | 3 Fichas, Promessa de Telhado |
| C13 | Quarto trancado por dentro, atrás da parede rachada | **Baú: 1 Ficha,** Peso dos Mil, Carretel de Marga, Lembrança: Foto |
| C14 | O Eixo: a Roda inteira, sem teto, só céu | O fim |

## Montagem visual

O gerador lê a planta e coloca chão, paredes de 4 m, cantos, portas e colisão. Depois aplica o **tema** da zona: paleta, luzes, névoa e lista de adereços por tipo de sala. Salas de chefe, C2, C3 e F3 têm pé-direito de 12 m, com paredes empilhadas. Rampas usam plano inclinado para a colisão, com degraus só no visual.

Adereços nunca invadem uma faixa de 3 m entre portas e usam semente fixa por sala, para o cenário ser sempre igual.
