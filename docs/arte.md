# Arte do jogo

Etapa atual: as seis classes até o estágio III, Cravo, os três inimigos comuns do Poço, os três moradores do Patamar, o cenário e as três armaduras do Ossuário.

## Origem

| Arquivo | Fonte | Licença |
| --- | --- | --- |
| `descartado.glb` (Trapos), `guarda.glb` (Couro de Guarda), `cinzas.glb`, `costelas.glb`, `treino.glb` (armaduras do Ossuário), `espadachim.glb` (traje do estágio III), `mago2.glb`, `assassino2.glb`, `guardiao2.glb`, `lamina2.glb`, `ceifador2.glb` (estágio II), `mago3.glb`, `assassino3.glb`, `guardiao3.glb`, `lamina3.glb`, `ceifador3.glb` (estágio III), `cravo.glb`, `esquecido.glb` (Guarda Esquecido), `bento.glb`, `zita.glb`, `tome.glb`, `colono.glb`, `besteiro.glb` | Roupa, cabelo, armadura e pintura feitos em `art/`, sobre a malha humana e as variações de corpo do MakeHuman (commit `a8bc2d54`) | CC0 |
| `armas.glb` | Feitas em `art/armas.py` | Do projeto |
| `cenario.glb` | Peças e pintura feitas em `art/cenario.py` | Do projeto |
| `patamar.glb` | Peças e pintura feitas em `art/patamar.py` | Do projeto |
| `dungeon.glb` | Cenário da KayKit, baixado só no visual antigo | CC0 |
| `moves.glb` | Movimentos de corpo humano do Mesh2Motion, recortados por `scripts/build-moves.mjs` e adaptados ao abrir o jogo por `src/render/retarget.ts` | CC0 |
| `anims.glb` | Clipes da KayKit, só para os bonecos do visual antigo | CC0 |

Nenhum serviço pago nem gerador de imagem entrou no processo.

## Medidas

| Modelo | Triângulos | Malha leve | Texturas | Arquivo |
| --- | --- | --- | --- | --- |
| Trapos da Cerimônia, com peças de classe | até 16.000 | cerca de 7.000 | 1 | 1,11 MB com as peças de classe |
| Couro de Guarda, vestido no estágio II | 15.997 | cerca de 8.200 | 1 | 1,29 MB com as peças de classe, fora do primeiro download |
| Manto de Cinzas, Colete de Costelas e Faixas de Treino, com as peças de classe | até 15.854 | | 1 cada | de 1,3 a 1,4 MB cada, em segundo plano |
| Espadachim, estágio III | 15.999 | 9.200 | 1 | 0,88 MB, baixado só ao vestir |
| Mago, Assassino, Guardião, Lâmina Arcana e Ceifador, estágio II | até 16.000 em cada caminho | | 1 cada | de 0,88 a 1,18 MB cada, em segundo plano |
| As mesmas classes, estágio III | até 16.000 em cada caminho | | 1 cada | de 0,9 a 1,3 MB cada, em segundo plano |
| Cravo, corpo | 20.443 | 9.900 | 1 | 1,16 MB com tudo |
| Cravo, franja que aparece sem a máscara | 1.556 | 770 | a mesma | |
| Cravo, máscara | 1.552 | 690 | a mesma | |
| Guarda Esquecido | 7.999 | 5.167 | 1 | 0,55 MB, em segundo plano |
| Bento, Nona Zita e Tomé | até 11.000 cada | de 5.183 a 6.493 | 1 cada | de 0,55 a 0,63 MB cada, em segundo plano |
| Colono do Poço | 7.999 | 4.110 | 1 | 0,59 MB, em segundo plano |
| Besteiro de Vigia | 8.000 | 4.348 | 1 | 0,55 MB, em segundo plano |
| Armas: três espadas, machado de Cravo, cajado, adaga, machado de lenha, dois escudos, espada de vidro, foice, martelo e besta | até 1.820 cada | | 1 cada | 0,64 MB |

| Cenário do Poço: 46 peças e uma pintura de 2048 px | 27.119 no total | | 1 | 1,15 MB |
| Patamar: 41 peças e uma pintura de 2048 px | 28.239 no total | | 1 | 1,04 MB, em segundo plano |

As malhas usam os 23 ossos e os nomes da KayKit, e mais alguns só de balanço (pálpebras, mechas, abas, chaves e correntes), que os clipes não conhecem. A malha leve entra na qualidade baixa.

| Cena | Chamadas antes | Agora | Triângulos antes | Agora |
| --- | --- | --- | --- | --- |
| Poço, computador | 86 | 89 | 114.575 | 150.563 |
| Cravo, computador | 52 | 50 | 89.360 | 182.046 |
| Poço, celular 844×390 | 71 | 73 | 111.924 | 120.276 |
| Cravo, celular 844×390 | 38 | 36 | 86.303 | 109.785 |

Com os modelos do Guarda e dos moradores, a sala P5 do Poço chegou a 73 chamadas e 190.629 triângulos no computador, e a 71 e 189.550 em 844×390. O Patamar chegou a 116 e 200.815 no computador, e a 84 e 108.492 em 844×390.

Com colonos e besteiros, a vista mais pesada encontrada foi da sala P8 para a P7, com cinco inimigos: 113 chamadas e 336.047 triângulos no computador, 98 e 238.500 em 844×390 na qualidade baixa. Para ficar abaixo do teto, o contorno dos inimigos some a partir de 11 m nessa qualidade; nas outras, a partir de 18 m.

As medidas da tabela são com o Guardião, que leva duas peças nas mãos. Em luta, com o Espadachim, faíscas, labaredas e cacos na tela, o computador chegou a 94 chamadas e 208.296 triângulos.

O teto para celular é de 150 chamadas e 250 mil triângulos. Os quadros por segundo em aparelho real ainda não foram medidos: o ambiente de desenvolvimento desenha por software.

O primeiro download soma 11,97 MB com os movimentos novos (0,23 MB), para um teto de 12 MB. O Couro de Guarda, os inimigos comuns e os moradores vêm em segundo plano, depois do título, e o traje do estágio III só ao vestir (`LATE`, em `src/render/assets.ts`). Enquanto a roupa não chega, o boneco segue com a anterior.

## Roupas e evolução

Quem começa usa camisa rasgada, corda e pés enfaixados. A armadura veste o corpo inteiro e a classe põe peças por cima; no mesmo lugar, a peça da classe vence. `src/data/wardrobe.ts` decide o modelo e as peças a partir do que o save já guarda: armadura, classe, estágio, caminho e melhoria da arma. O save não mudou.

Cada roupa é um arquivo com os mesmos vértices e várias listas de triângulos (`cinto`, `faixa`, `bainha1`, `bainha2`, `aura`, `vento`, `capuz`, `lenco`, `bainhas`, `ombreira`, `runas`, `fusos`, `luvamao`, `luvapunho`), então vestir ou tirar uma peça não aumenta as chamadas de desenho. O número do grupo vai em `_MASCARA.w`, na ordem de `GRUPOS`, em `art/acabamento.py`. Se um traje ainda não foi baixado, aparece o do estágio anterior.

No jogo de hoje dá para ver Trapos, o Espadachim no estágio I e o Couro de Guarda, na sala P8. Os estágios II e III estão no Estúdio de arte, em "Roupa e evolução", porque a evolução de classe ainda não existe no jogo. A espada de recruta é lisa e ganha gravação acesa a partir de +4.

![Do começo ao estágio III](img/evolucao-espadachim.jpg)

No estágio I, o Mago usa capuz caído e bolsa de papéis, o Assassino usa lenço no rosto e duas bainhas em V, e o Guardião usa ombreira de couro e escudo remendado. Cada um tem arma própria no estilo novo (`arma_cajado`, `arma_adaga`, `arma_machado`, `arma_escudo`, em `art/armas.py`) e um porte: cajado em pé, pontas das adagas para baixo, escudo ao lado do corpo. A mão esquerda tem duas malhas, solta (`mao`) e fechada (`punho`), e o grilhão cobre a emenda. "Mostrar capuz, elmo e máscara", nas Opções, tira o lenço do Assassino e o que cobre a cabeça no estágio II.

Sobre os Trapos só existem as peças do estágio I; as do II pedem o Couro de Guarda.

A Lâmina Arcana usa uma braçadeira de runas no braço da espada e a Espada de Vidro. O Ceifador de Fios usa colar de fusos, fios soltos na nuca, luvas sem dedos e a Foice de Tecelão. Fora da luta ele leva a foice em pé, em uma mão; no golpe e na guarda a esquerda fecha na haste e a lâmina gira para a frente.

Machados e foice têm o gume modelado em -X, e nos golpes a mão avança para +X. Por isso entram virados meia volta (`ONE_EDGE`, em `src/render/character.ts`).

![As seis classes no primeiro estágio](img/classes-estagio-1.jpg)

## Estágio II

`art/segundo.py` veste as cinco classes sobre o Couro de Guarda. É um arquivo por classe, com um grupo de peças por caminho, então os dois caminhos dividem pintura e malha e não somam chamadas de desenho. Cada caminho tem a cor do próprio brilho (`glow`, em `src/data/wardrobe.ts`).

| Classe | Caminho | Traje |
| --- | --- | --- |
| Mago | Piromante | Manto curto de barra em brasa, frascos no cinto e uma luva grossa |
| Mago | Criomante | Manto claro até o tornozelo, gola alta em pontas e cristais nos ombros |
| Assassino | Sombra | Capuz justo, máscara e capa que se desfaz em fumaça |
| Assassino | Venéfico | Máscara com filtros, luvas e bandoleira de frascos |
| Guardião | Bastião | Elmo aberto, peitoral de placas, saiote de tiras e joelheiras |
| Guardião | Paladino Quebrado | Peitoral branco remendado com ouro, manto com o selo riscado e colar de chave |
| Lâmina Arcana | Cavaleiro Rúnico | Casaco comprido com runas na barra e placas nos ombros |
| Ceifador de Fios | Colhedor | Capa partida em duas pontas, faixa de fios e fusos |

Capuz, elmo e gola alta escondem só as mechas que atravessariam o pano (`cabelo`, `topete`, `nuca`).

Em 844×390, na sala P9, a mais pesada, o Bastião chegou a 113 chamadas e 203.019 triângulos, e o Criomante a 111 e 200.409.

![Estágio I ao lado do II](img/classes-estagio-2.jpg)

## Estágio III

`art/terceiro.py` segue a mesma regra. O caminho escolhido no II continua no save com o mesmo nome (`piromante` vira Arquimago do Sol Morto), e o estágio IV usa o traje do III até ter o próprio.

| Vem de | Traje | De costas |
| --- | --- | --- |
| Piromante | Arquimago do Sol Morto: chapéu largo rasgado e manto preto | Um eclipse aceso |
| Criomante | Soberano do Inverno: coroa baixa de gelo | Capa rígida, em leque de placas |
| Sombra | Senhor da Penumbra: meia máscara e gola alta | Três capas que viram fumaça |
| Venéfico | Rei das Mil Toxinas: coroa de espinhos, casca e garras | Coluna de espinhos verdes |
| Bastião | Muralha Viva: pedra cintada de ferro e escudo de torre | Um muro com ameias |
| Paladino Quebrado | Juiz sem Deus: elmo sem rosto e balança partida | Halo quebrado e capa queimada |
| Cavaleiro Rúnico | Lâmina do Firmamento: casaco de constelações e ombreira de cristal | Oito lâminas em arco |
| Colhedor | Fim da Linha: capuz fundo e gola de fusos em pé | Manto que termina em fios |

O escudo da Muralha Viva é só imagem: a defesa e o alcance são os do escudo equipado.

Em 844×390, na sala P9, as medidas foram de 112 a 114 chamadas e de 202.253 a 209.477 triângulos.

![Estágio II ao lado do III](img/classes-estagio-3.jpg)

## Armaduras do Ossuário

`art/ossuario.py` faz as três. Cada arquivo traz também as peças do estágio I das seis classes e as dos dois caminhos do Espadachim, como o Couro de Guarda.

- **Manto de Cinzas:** manto cinza até a canela, barra comida pelo fogo e fichas de osso penduradas na costura.
- **Colete de Costelas:** costelas amarradas sobre o couro e uma coluna de osso que desce as costas e balança como cauda.
- **Faixas de Treino:** peito e braços enfaixados, calça larga na cor escolhida pelo jogador, sandália de palha e faixa com nó nas costas.

Elas só aparecem no Estúdio de arte, em "Armaduras" e em "Roupa e evolução", porque o Ossuário ainda não existe no jogo e os itens não foram criados. Do estágio II em diante, as outras cinco classes seguem com o traje da classe, que cobre a armadura.

Em 844×390, com o Ceifador, a sala P9 teve 111 chamadas e até 205.535 triângulos.

![Armaduras do Ossuário](img/armaduras-ossuario.jpg)

## Guarda e moradores

`art/gente.py` monta os quatro. O Guarda Esquecido usa elmo fechado com olhos acesos, meio anel do Conclave, peitoral rasgado que mostra as costelas e um tabardo com o selo riscado; leva espada larga e escudo de torre. Bento usa avental chamuscado e martelo, Nona Zita usa xale, coque preso com um fuso e saia longa, e Tomé usa colete, boina e bolsa atravessada.

`src/render/people.ts` escolhe o modelo. Até o arquivo chegar, ou no visual antigo, aparece o da KayKit; a troca acontece no lugar, sem mexer na luta. De perto, os moradores olham para o herói. Escala, alcance e tempos do Guarda não mudaram.

![Guarda e moradores, novo e antigo](img/guardas-e-moradores.jpg)

## Esqueletos do Poço

`art/ossos.py` monta os dois. Crânio, costelas, bacia, mãos e pés são volumes por distância, unidos e cortados em numpy e depois transformados em malha. O Colono tem maxilar torto, metade da camisa, grilhões e dedos compridos. O Besteiro usa capuz curto, peitoral de tiras, um ombro protegido e a aljava no quadril.

A mão que mira aponta para +X, então as bestas, nova e antiga, entram viradas um quarto de volta (antes a antiga apontava para o lado). No corpo adulto a coronha vai ao ombro e a mão esquerda apoia à frente. Escala, alcance e tempos não mudaram.

![Colono e Besteiro, novo e antigo](img/esqueletos-do-poco.jpg)

## Cenário

`art/cenario.py` faz a pintura e as peças. As pedras têm tamanhos e quinas diferentes, e as fiadas continuam de uma peça para a outra, então três paredes e três pisos se misturam sem mostrar emenda. As peças têm os nomes e as medidas das antigas: tamanho das salas, colisões, rotas e altura dos pisos não mudaram. Contrafortes, arcos, estandartes e correntes são só imagem.

`src/render/levelview.ts` monta cada sala em uma malha só, com a luz das tochas e a sombra dos cantos guardadas em cada vértice, então mais detalhe não aumenta as chamadas de desenho. `sceneryMaterial`, em `src/render/materials.ts`, desenha essa luz em degraus: quente perto da tocha, azul e violeta na sombra.

No visual antigo volta o cenário da KayKit. Ele é baixado nessa hora, e a troca acontece no lugar, sem mexer na luta.

| Vista em 844×390, qualidade baixa | Chamadas antes | Agora | Triângulos antes | Agora |
| --- | --- | --- | --- | --- |
| P1 | 69 | 70 | 114.312 | 104.031 |
| P3 | 55 | 57 | 117.483 | 102.678 |
| P5 | 46 | 47 | 143.677 | 115.885 |
| P8 | 88 | 89 | 224.805 | 183.551 |
| P8 olhando para a P7 | 98 | 98 | 238.500 | 191.936 |
| P9 | 110 | 111 | 237.691 | 197.769 |
| Patamar, praça | 85 | 44 | 123.614 | 170.620 |

![Cenário, antes e depois](img/cenario-antes-depois.jpg)

## Patamar

`art/patamar.py` reaproveita as formas do Poço com outra pintura e soma peças próprias. É uma casa de máquinas que virou abrigo: reboco sobre tijolo, lambri, vigas, canos e engrenagens de bronze, toldos de retalhos e varais de lanternas. Cada sala tem função: medalhão em volta da Roca, forja e ferramentas do Bento, tapete e colcha da Nona Zita, prateleiras do Tomé e quadro de máquinas no elevador.

A Roda perdeu três setores. Os fios da Nona Zita seguram as pontas do aro, e ela só balança.

Móveis de parede ficam rentes a ela, e o que é alto fica acima da cabeça. Os toldos só existem vistos de baixo, então não tapam a câmera. Colisões, rotas e posição dos moradores não mudaram.

`patamar.glb` chega em segundo plano. Até lá, o Patamar aparece com as peças do Poço, e a troca acontece no lugar. As vistas medidas em 844×390 foram de 21 a 60 chamadas e de 99.921 a 172.149 triângulos.

![Patamar, antes e depois](img/patamar-antes-depois.jpg)

## Ossuário

Inimigos em `art/contados.py`, cenário em `art/ossario_cena.py`, armas de osso em `armas2`. Tudo chega em segundo plano (`ossos.glb` tem 411 KB) e fica fora do primeiro download.

| Vista em 844×390 | Triângulos |
| --- | --- |
| O2 | 233 mil |
| O3 | 244 mil |
| O6 | 192 mil |
| O7 | 186 mil |
| O9 | 188 mil |
| Luta com a Catraca | 230 mil |

Nenhuma dessas vistas passou de 137 chamadas de desenho. Em 1280×720, a O2 chega a 306 mil triângulos.

## Prólogo

`art/prologo.py` tem Marga (com o bebê), a criança, Aurel e Othon. Os painéis 5 a 9 de `src/render/panels.ts` usam esses modelos. A criança é modelada em tamanho adulto e reduzida em `people.ts` (`KID`), para os clipes servirem; ela serve a Aurel e ao herói, com outra paleta. Os braços que apontam ou seguram algo são posicionados por `reach`, em dois ossos.

O Lobo de Fumaça é feito em código (`makeWolf` e `runWolf`, em `procedural.ts`), com patas de duas juntas.

Os quatro chegam em segundo plano, enquanto se cria o personagem. `loadPanel` espera o modelo antes de desenhar o quadro.

![Prólogo, antes e depois](img/prologo-antes-depois.jpg)

![Boneco de treino, antes e depois](img/boneco-antes-depois.jpg)

O Badalo (`arma_badalo`) está em `armas`, e o boneco de treino do Patamar (`arma_boneco`), em `armas2`.

## Movimento

Os clipes da KayKit foram feitos para um boneco de perna curta. No corpo adulto viravam marcha de joelho alto, corrida agachada e golpe de perna dura. Os modelos novos usam agora 67 movimentos de corpo humano, em `src/data/moves.ts`:

- `MOVES` diz de que clipe sai cada movimento, qual trecho, quando a arma corta (`hit`) e a que velocidade o pé não patina (`pace`).
- `CHOREO` dá o gesto de cada golpe, por arma e por inimigo; `SKILL_MOVES`, o das técnicas; `MANNER`, o jeito próprio de alguém parar, andar ou trabalhar.
- `COMMON` traduz os nomes da KayKit, que o jogo ainda usa por causa do visual antigo.

Mudou um recorte? Rode `npm run moves`: ele baixa a biblioteca para `.cache` e refaz `public/assets/moves.glb` (226 KB).

`retarget.ts` copia a rotação de cada osso no mundo, põe os pés no chão com a medida da perna e fecha a mão esquerda no cabo. `Character.travel` escolhe entre andar, trotar, correr e disparar pela velocidade, com o mesmo pé na frente ao trocar. De lado e de costas, o quadril vira para o caminho e o tronco continua no alvo. No golpe, `Character.attack` estica o clipe para o corte cair no instante do dano (nas medidas, até 50 ms, contra até 180 antes), segura os saltos no agachamento, e a lâmina gira até o fio ficar na frente. Tempos, alcances e colisões continuam iguais.

## Pegada

Não há ossos de dedo no jogo, então a mão já sai fechada da malha. `Body.grip`, em `art/base.py`, encosta um cabo do raio da arma na palma, na linha dos nós dos dedos, e gira cada falange até tocar nele. Nos movimentos de duas mãos, a esquerda segue o eixo do cabo e o pulso gira em volta dele. Andando, Cravo, o Lanceiro e o Porta-Osso levam a arma nas duas mãos.

## Sensação de vida

`src/render/life.ts` roda depois dos clipes, só nos modelos novos, e segue princípios clássicos da animação: tronco, cabeça e braços chegam em tempos diferentes e passam um pouco do ponto; o golpe arma, exagera e estica; o corpo respira, pisca, olha para o adversário e inclina na arrancada; cabelo, casaco, chaves e correntes são pêndulos com mola. É só imagem: tempo de golpe, alcance e colisão não mudam.

## Luz e efeitos

A referência de nível é uma silhueta grande, corpo escuro e uma cor forte acesa, sem sair do manhwa. Cravo tem pregos e barra do manto em brasa, coroa na máscara e o machado rachado de calor; a brasa sobe quando ele arma o golpe e fica mais forte na fase 2. O Espadachim tem cachecol, bordas douradas e runas na lâmina.

Labareda, estouro e chão rachado são texturas desenhadas em código, em tons duros e com borda de nanquim. Os cacos são uma única malha repetida. O rastro (`src/render/trail.ts`) segue a lâmina de verdade. As grades da arena de Cravo viraram fornalhas. A luz de Cravo e o clarão dos golpes usam lâmpadas que a cena já tinha. "Reduzir clarões" desliga estouro e clarão.

## Como a textura funciona

O canal alfa da pintura diz quanto a cor escolhida na criação tinge aquele ponto; não é transparência. De 0,5 a 1 é tinta; abaixo de 0,5 o ponto tem brilho próprio, como brasa e runas. `_MASCARA` marca pele, cabelo, pano, a máscara e a franja. `_TRACO` guarda a normal suave e a espessura do contorno.

## Fora deste piloto

O estágio IV e os caminhos proibidos ainda não têm modelo novo. Em movimento rápido, os fios do Colhedor e o manto do Soberano do Inverno podem atravessar um pouco a capa. O pano tem dois segmentos por aba e não colide com a arma.

![Espadachim](img/espadachim-antes-depois.jpg)

![Cravo](img/cravo-antes-depois.jpg)

![Segunda e terceira versões](img/nivel-antes-agora.jpg)
