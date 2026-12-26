# 15. Três zonas novas, inimigos, chefes e curva

Continuação das páginas 07 e 08, com as mesmas regras de leitura de golpe e de planta.

## Ordem da campanha

`Poço → Ossuário → Fundição → Névoa → Academia → Catedral`, com o **Norte** opcional depois da Academia. O elevador ganha duas peças: a Fundição leva à Névoa (Motor), Bruma dá os Cabos Novos (Academia) e Valência dá a Chave Mestra (Catedral e Norte).

Campanha estimada: 6 a 8 horas, 9 com o Norte. É projeção de design, sem teste.

## Curva nova

A Catedral ficou mais forte, porque agora vem depois de duas zonas novas; os valores dela já estão atualizados na página 07. Poço, Ossuário e Fundição **não mudam**.

| Zona | Nível ao sair | Melhoria da arma | Fios na primeira passada |
| --- | --- | --- | --- |
| Poço | 8 | +0 | 1.475 |
| Ossuário | 17 | +2 | 5.800 |
| Fundição | 24 | +4 | 11.670 |
| Névoa | 31 | +5 | 16.300 |
| Academia | 37 | +6 | 20.510 |
| Norte, opcional | 41 | +7 | 23.700 |
| Catedral | 44 sem o Norte, 47 com ele | +8 | 29.860 |

Conta: 60% dos Fios vão para nível, com uma passada e meia extra pelos inimigos comuns.

## Inimigos novos

| ID | Nome | Zona | Vida | Defesa | Postura | Ataque leve / pesado | Vel. | Fios | Modelo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| lanterneiro | Lanterneiro | Névoa | 330 | 42 | 60 | 205 / 285 | 2,8 | 290 | Rogue de casaco, lanterna procedural |
| sussurro | Sussurro | Névoa | 210 | 30 | 25 | 200 / 270 | 3,2 | 320 | Skeleton\_Mage escuro e translúcido |
| fiscal | Fiscal de Nomes | Névoa | 400 | 48 | 75 | 215 / 300 | 3,0 | 420 | Knight sem elmo, casaca, bengala-espada |
| calouro | Calouro | Academia | 290 | 45 | 45 | 220 / 300 | 3,2 | 250 | Rogue ou Mage com faixa azul |
| duelista | Duelista | Academia | 470 | 55 | 80 | 240 / 330 | 3,5 | 520 | Knight leve, espada fina |
| livro | Livro-Vivo | Academia | 240 | 40 | 25 | 225 / 310 | 3,8 | 360 | Procedural: livro que voa |
| uivo | Uivo | Norte | 320 | 50 | 40 | 270 / 370 | 4,8 | 300 | Procedural: lobo de gelo |
| desertor | Desertor Congelado | Norte | 560 | 68 | 90 | 285 / 400 | 2,8 | 640 | Barbarian azulado, lança |
| estatua | Estátua de Vigília | Norte | 700 | 85 | 130 | 300 / 430 | 2,2 | 760 | Knight de pedra, 1,2× |

### Golpes

| ID | Golpe | Aviso | Ativo | Recup. | Alcance | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| lanterneiro | Lanternada | 600 / 550 | 130 | 850 | 2,2 | Segundo golpe acumula 25 de Queimadura |
| lanterneiro | Óleo aceso | 900 | projétil 9 m/s | 1.200 | 9 | Poça de 2 m por 4 s |
| sussurro | Voz na nuca | 1.000 | 200 | 1.300 | 2,5 | Some e surge atrás; o som diz o lado |
| sussurro | Nome errado | 1.200 | projétil 10 m/s | 1.300 | 14 | Atingido, sua barra de Energia fica escondida por 5 s |
| fiscal | Três perguntas | 550 / 450 / 800 | 110 | 950 | 2,8 | O terceiro muda: corte ou estocada |
| fiscal | Conferir | 700 | 600 | 1.000 | – | Postura de aparo; atacar nela é punido com 1 leve |
| calouro | Golpe ensaiado | 500 / 500 | 120 | 1.000 | 2,2 | Em grupo, atacam em fila |
| calouro | Erro de feitiço | 1.100 | 250 | 1.500 | 4,0 | 30% das vezes estoura na própria mão |
| duelista | Saudação | 900 | 120 | 800 | 5,0 | Investida; se for aparada, 60 de postura |
| duelista | Finta | 450, pausa de 350 | 110 | 900 | 2,6 | Atrasa quem esquiva cedo |
| livro | Página cortante | 650 | projétil 15 m/s | 1.000 | 12 | Três em leque |
| livro | Capítulo Final | 1.300 | 300 | 1.600 | 3,5 | Indefensável; fecha sobre o jogador |
| uivo | Bote | 450 | 250 | 750 | 5,5 | Ataca em par, com 600 ms entre os dois |
| uivo | Chamado | 1.400 | – | 1.000 | 12 | 15% de velocidade aos outros; interrompível |
| desertor | Estocada de gelo | 700 | 130 | 900 | 4,2 | 30 de Gelo |
| desertor | Varrida baixa | 900 | 220 | 1.200 | 3,6 | Pesado |
| estatua | Despertar | – | – | – | – | Imóvel até o jogador passar ou atacar; poeira cai 1 s antes |
| estatua | Peso de Pedra | 1.100 | 200 | 1.500 | 3,8 | Pesado, com onda de 2 m |

### Elites

| ID | Nome | Vida | Defesa | Postura | Ataque leve / pesado | O que muda | Prêmio |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cobrador | Cobrador de Nomes | 1.900 | 48 | 130 | 250 / 390 | Fiscal 1,25×; a cada 25% de vida rouba uma habilidade sua até o fim da luta; quebrar a postura devolve | Vela que Não Aquece, 1 Ficha, 2.200 Fios |
| cadeira | Primeira Cadeira | 2.300 | 55 | 120 | 280 / 420 | Troca entre três das classes base, com faixa de cor correspondente | Luva Canhota, 1 Ficha, 3.000 Fios |
| sentinela | Sentinela do Norte | 3.000 | 78 | 170 | 320 / 480 | Lança e escudo; só abre a guarda depois de atacar ou ser aparada | Coração em Conserva, 1 Ficha, 4.000 Fios |

## Chefes novos

| ID | Chefe | Vida | Defesa | Postura | Ataque leve / pesado | Fios | Duração alvo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bruma | Bruma, a que Assina por Todos | 7.000 | 48 | 180 | 285 / 460 | 8.500 | 135 s |
| valencia | Diretora Valência, Nota Mil | 8.200 | 56 | 190 | 310 / 500 | 10.500 | 145 s |
| inverno | O Último Inverno, opcional | 10.000 | 72 | 250 | 370 / 600 | 14.000 | 165 s |
| devolvido | O Primeiro Devolvido, Fuso Infinito | Escala com o andar | 66 | 200 | Escala | 20.000 | 180 s |

### Bruma — ensina a duvidar

Mage de vestido cinza e véu, sem rosto. Praça de neblina com sete lampiões. **Só o lampião certo ilumina a Bruma verdadeira.**

| Golpe | Aviso | Recup. | Resposta |
| --- | --- | --- | --- |
| Assinatura (3 leves) | 600 / 500 / 750 | 900 | Aparar |
| Carta selada (projétil, volta) | 800 | 1.000 | Aparar devolve a ela |
| Coro de nomes (pesado, anel) | 1.200 | 1.400 | Esquivar através |
| Sumir | 700 | – | Surgem 3 Brumas; só a real tem sombra |
| Riscar o nome (indefensável) | 1.300 | 1.800 | Sair da luz do lampião |

**Fase 2, em 55%:** apaga 3 lampiões; dá para reacender com um golpe, e cada um revela a verdadeira por 5 s. **Fase 3, em 20%:** assume a silhueta de alguém que o jogador conhece, Aurel ou Marga, e luta pior, chorando.

### Valência — ensina a variar

Mage de branco com cetro de duas mãos. Arena-auditório. **Ela dá nota.** Uma lousa mostra a nota de estilo do jogador, de 0 a 10: sobe com aparo, esquiva perfeita, técnica diferente e crítico; cai ao repetir a mesma ação três vezes ou levar dano.

| Golpe | Aviso | Recup. | Resposta |
| --- | --- | --- | --- |
| Aula prática (2 leves) | 600 / 650 | 900 | Aparar |
| Quadro cheio (5 projéteis em desenho) | 1.000 | 1.100 | Ler o desenho e achar o vão |
| Reprovação (pesado) | 1.100 | 1.400 | Esquivar e punir |
| Prova surpresa (indefensável, chão em xadrez) | 1.200 | 1.200 | Ir para a casa apagada |
| Chamar turma | 1.500 | 1.500 | 2 calouros com 60 de vida |

Nota 8 ou mais quando ela usa Reprovação: ela perde o equilíbrio e a postura cai 60. Nota 3 ou menos: os avisos ficam 10% mais curtos, nunca abaixo do mínimo da página 07. **Fase 2, em 50%:** larga o cetro, usa as mãos e quatro elementos. **Final:** se a luta terminar com nota 10, ela se rende em vez de cair.

### O Último Inverno — ensina paciência

Knight de gelo, 1,8×, com espadão e uma lança partida nas costas. Lago congelado que racha.

| Golpe | Aviso | Recup. | Resposta |
| --- | --- | --- | --- |
| Nevasca (3 leves longos) | 750 / 700 / 1.100 | 1.300 | O último atrasa muito |
| Lança do céu (pesado, 3 pontos) | 1.200 | 1.400 | Andar em arco |
| Quebrar o lago (pesado, linha) | 1.100 | 1.500 | O chão some por 6 s, com beirada marcada |
| Silêncio (indefensável, 8 m) | 1.500 | 2.000 | Entrar atrás de um bloco de gelo |
| Guarda do Norte | 600 | 1.000 | Desvia leves; pesado ou técnica quebra |

Cair na água causa 25% da vida e devolve o jogador à borda. **Fase 2, em 50%:** o vento para. Ele luta calado, com movimentos de Mestre Ivo, 15% mais rápido.

### O Primeiro Devolvido

Veste o que o jogador vestia no prólogo. Usa **a classe, as técnicas, o Dom e a Cantiga do próprio jogador**, com dano normalizado para matar em 4 golpes leves e 2,6 pesados. A IA joga bem, não perfeito: apara 35% dos leves e esquiva 40% dos pesados. A cada quarto de vida, diz uma linha do Diário.

---

# Plantas

Conferidas por script do mesmo jeito que as da página 08: sem sobreposição, portas encostadas, alturas compatíveis nas duas pontas de cada rampa e todas as salas alcançáveis.

## Zona 5: Bairro da Névoa

**Fantasia:** uma cidade educada que esqueceu o nome dos vizinhos. **Paleta:** cinza-azulado, amarelo de lampião, tijolo. **Ensina:** ouvir e desconfiar. **Duração:** 40 a 50 min.

```json
{
  "id": "nevoa", "spawn": "N1", "boss": "N12",
  "rooms": {
    "N1": {"rect": [0, 0, 3, 3], "y": 0, "enemies": []},
    "N2": {"rect": [3, 1, 5, 2], "y": 0, "enemies": ["lanterneiro", "lanterneiro"]},
    "N3": {"rect": [8, 0, 5, 5], "y": 0, "enemies": ["lanterneiro", "fiscal", "sussurro"]},
    "N4": {"rect": [13, 1, 4, 1], "ramp": [0, 4], "enemies": []},
    "N5": {"rect": [17, 0, 4, 4], "y": 4, "enemies": ["sussurro", "lanterneiro"]},
    "N6": {"rect": [17, 4, 3, 4], "y": 4, "enemies": ["fiscal", "lanterneiro"]},
    "N7": {"rect": [13, 8, 7, 3], "y": 4, "enemies": ["fiscal", "fiscal", "sussurro"]},
    "N8": {"rect": [9, 9, 4, 1], "ramp": [4, 0], "enemies": []},
    "N9": {"rect": [5, 8, 4, 4], "y": 0, "enemies": ["ELITE cobrador"]},
    "N10": {"rect": [8, 5, 1, 3], "y": 0, "enemies": []},
    "N11": {"rect": [3, 9, 2, 1], "y": 0, "enemies": []},
    "N12": {"rect": [-4, 7, 7, 7], "y": 0, "enemies": ["CHEFE bruma"]},
    "N13": {"rect": [21, 1, 3, 3], "y": 4, "enemies": ["sussurro", "sussurro"]},
    "N14": {"rect": [3, 3, 4, 3], "y": 0, "enemies": ["lanterneiro", "lanterneiro", "lanterneiro"]}
  },
  "doors": [
    ["N1", "N2", "livre"], ["N2", "N3", "livre"], ["N3", "N4", "livre"], ["N4", "N5", "livre"],
    ["N5", "N6", "livre"], ["N6", "N7", "livre"], ["N7", "N8", "livre"], ["N8", "N9", "livre"],
    ["N9", "N10", "livre"], ["N10", "N3", "atalho"], ["N9", "N11", "livre"], ["N11", "N12", "chefe"],
    ["N5", "N13", "segredo"], ["N2", "N14", "chave"]
  ]
}
```

| Sala | Lugar e intenção | Itens |
| --- | --- | --- |
| N1 | **Roca** no saguão de um hotel; a recepção chama você por nomes errados | Página 5 do Diário |
| N2 | Rua dos Lampiões; o segundo lanterneiro está longe | 2 Limalhas Vivas |
| N3 | Praça das Lanternas; primeiro fiscal, sozinho no centro, e um sussurro que só se ouve | Névoa em pote |
| N4 | Escada entre prédios | – |
| N5 | Telhados: a névoa fica embaixo como mar | Carretel do Ouvido |
| N6 | Cartório: gavetas com nomes riscados | Chave do Cartório, para N14; Página 6 |
| N7 | Ponte coberta, dois fiscais em postos separados | Casaca de Fiscal |
| N8 | Descida para o cais | – |
| N9 | Cobrador de Nomes | Prêmio da elite |
| N10 | Alavanca do atalho para N3 | – |
| N11 | Porta com sete campainhas | – |
| N12 | Arena de Bruma. Ao vencer: Roca e entrada da Mesa Vazia | 3 Fichas, Cabos Novos, Dentadura do Juiz, Assinatura |
| N13 | Quarto sem espelhos, atrás da parede rachada | **Baú: 1 Ficha,** Espelho sem Dono |
| N14 | Depósito de cartas nunca entregues | **Baú: 1 Ficha,** Alfinete de Gravata, Página 7 |

## Zona 6: Academia de Altíssima

**Fantasia:** entrar pela porta da frente no lugar que nunca aceitaria você. **Paleta:** azul-marinho, latão, madeira, luz de manhã. **Ensina:** lutar contra gente treinada. **Duração:** 45 a 55 min.

```json
{
  "id": "academia", "spawn": "A1", "boss": "A13",
  "rooms": {
    "A1": {"rect": [0, 0, 4, 3], "y": 0, "enemies": []},
    "A2": {"rect": [4, 0, 6, 4], "y": 0, "enemies": ["calouro", "calouro", "calouro", "calouro"]},
    "A3": {"rect": [10, 1, 3, 2], "y": 0, "enemies": []},
    "A4": {"rect": [13, 0, 5, 5], "y": 0, "enemies": ["duelista", "calouro", "calouro"]},
    "A5": {"rect": [14, 5, 1, 4], "ramp": [0, 4], "enemies": []},
    "A6": {"rect": [11, 9, 6, 4], "y": 4, "enemies": ["livro", "livro", "duelista"]},
    "A7": {"rect": [17, 10, 4, 3], "y": 4, "enemies": ["calouro", "calouro", "duelista"]},
    "A8": {"rect": [21, 8, 3, 5], "y": 4, "enemies": ["livro", "livro", "livro"]},
    "A9": {"rect": [7, 10, 4, 1], "ramp": [4, 0], "enemies": []},
    "A10": {"rect": [3, 9, 4, 4], "y": 0, "enemies": ["ELITE cadeira"]},
    "A11": {"rect": [5, 4, 1, 5], "y": 0, "enemies": []},
    "A12": {"rect": [1, 10, 2, 1], "y": 0, "enemies": []},
    "A13": {"rect": [-7, 7, 8, 8], "y": 0, "enemies": ["CHEFE valencia"]},
    "A14": {"rect": [24, 9, 3, 3], "y": 4, "enemies": ["duelista", "duelista"]},
    "A15": {"rect": [10, 3, 3, 3], "y": 0, "enemies": ["livro", "calouro"]}
  },
  "doors": [
    ["A1", "A2", "livre"], ["A2", "A3", "livre"], ["A3", "A4", "livre"], ["A4", "A5", "livre"],
    ["A5", "A6", "livre"], ["A6", "A7", "livre"], ["A7", "A8", "livre"], ["A6", "A9", "livre"],
    ["A9", "A10", "livre"], ["A10", "A11", "livre"], ["A11", "A2", "atalho"], ["A10", "A12", "livre"],
    ["A12", "A13", "chefe"], ["A8", "A14", "segredo"], ["A3", "A15", "chave"]
  ]
}
```

| Sala | Lugar e intenção | Itens |
| --- | --- | --- |
| A1 | **Roca** atrás do armário da zeladoria, com um uniforme emprestado | Página 8 |
| A2 | Pátio: quatro calouros treinam em dupla e ignoram você até o primeiro golpe | 2 Limalhas Vivas |
| A3 | Mural de notas; o seu nome está em último, sem nota | – |
| A4 | Salão de Duelos: o duelista cumprimenta e espera; os calouros só entram depois | Carretel da Nota |
| A5 | Escadaria de retratos | – |
| A6 | Biblioteca: estantes cortam os projéteis dos livros | Índice Proibido, Página 9 |
| A7 | Dormitório | Mel, Farinha, Toga de Monitoria |
| A8 | Laboratório: frascos que explodem com Queimadura | Chave da Zeladoria, para A15 |
| A9 | Descida | – |
| A10 | Primeira Cadeira | Prêmio da elite |
| A11 | Alavanca do atalho para A2 | – |
| A12 | Antessala: a lista dos *transferidos*, que foram para a Fundição | Página 10 |
| A13 | Arena de Valência. Ao vencer: Roca | 3 Fichas, Chave Mestra, Cetro Nota Mil |
| A14 | Sala de Detenção, atrás da parede rachada | **Baú: 1 Ficha,** Relógio de Areia Molhada, 2 Limalhas Estelares |
| A15 | Depósito da zeladoria | **Baú: 1 Ficha,** Rodo e Balde, 2 Limalhas Vivas |

## Zona 7: Fronteira do Norte, opcional

**Fantasia:** o posto que todos juraram defender e ninguém rendeu. **Paleta:** branco, azul profundo, um único vermelho. **Ensina:** esperar. **Duração:** 35 a 45 min.

```json
{
  "id": "norte", "spawn": "G1", "boss": "G9",
  "rooms": {
    "G1": {"rect": [0, 0, 4, 4], "y": 0, "enemies": []},
    "G2": {"rect": [4, 1, 6, 3], "y": 0, "enemies": ["uivo", "uivo", "uivo"]},
    "G3": {"rect": [10, 0, 7, 7], "y": 0, "enemies": ["desertor", "desertor", "uivo", "uivo"]},
    "G4": {"rect": [17, 2, 4, 1], "ramp": [0, 6], "enemies": []},
    "G5": {"rect": [21, 0, 4, 5], "y": 6, "enemies": ["estatua", "estatua", "desertor"]},
    "G6": {"rect": [21, 5, 4, 4], "y": 6, "enemies": ["ELITE sentinela"]},
    "G7": {"rect": [17, 6, 4, 1], "ramp": [6, 0], "enemies": []},
    "G8": {"rect": [22, 9, 2, 2], "y": 6, "enemies": []},
    "G9": {"rect": [19, 11, 8, 8], "y": 6, "enemies": ["CHEFE inverno"]},
    "G10": {"rect": [4, 4, 4, 3], "y": 0, "enemies": ["estatua"]}
  },
  "doors": [
    ["G1", "G2", "livre"], ["G2", "G3", "livre"], ["G3", "G4", "livre"], ["G4", "G5", "livre"],
    ["G5", "G6", "livre"], ["G6", "G7", "livre"], ["G7", "G3", "atalho"], ["G6", "G8", "livre"],
    ["G8", "G9", "chefe"], ["G2", "G10", "segredo"]
  ]
}
```

| Sala | Lugar e intenção | Itens |
| --- | --- | --- |
| G1 | **Roca** numa guarita soterrada | Página 11 |
| G2 | Campo aberto; os uivos atacam em par, o terceiro observa | Mel, Peixe |
| G3 | Lago raso com barcos presos no gelo | Lança do Posto |
| G4 | Trilha | – |
| G5 | Muralha: das quatro estátuas, duas são inimigas e duas são só pedra | **Baú: 1 Ficha,** 2 Limalhas Estelares |
| G6 | Sentinela do Norte | Prêmio da elite |
| G7 | Alavanca do atalho para G3 | – |
| G8 | Fogueira apagada, doze espadas fincadas | Carretel do Norte |
| G9 | Arena do Último Inverno. Ao vencer: Roca | 3 Fichas, Fôlego Branco, Capa do Posto |
| G10 | Cripta na neve, atrás da parede rachada | **Baú: 1 Ficha,** Sapato de Chumbo |

## Cenário fora da masmorra

O pacote de masmorra cobre a Academia por dentro. Fachadas, telhados, lampiões, pinheiros, neve, lago e muralha são feitos em código, com caixas chanfradas, janelas em textura gerada e o mesmo material toon. A névoa é parte da jogabilidade: visão limpa até 12 m no Bairro, sempre com a silhueta de quem ataca destacada.

## Fichas, conta nova

| Fonte | Antes | Agora |
| --- | --- | --- |
| Chefes da campanha, 3 cada | 12 | 21 |
| Elites | 4 | 7 |
| Baús | 8 | 14 |
| **Zonas** | **24** | **42** |
| Fendas, primeira vez | – | 8 |
| Tarefas | – | 6 |
| **Total possível por Volta** | **24** | **56** |

Com 42 Giros de Dom, a garantia assegura pelo menos um S ou SSS. A chance de um SSS é de 34%, medida em 50 mil simulações.
