# Arte dos personagens

Etapa atual: as seis classes no primeiro estágio, o Espadachim até o estágio III, Cravo, o Guarda Esquecido e os três moradores do Patamar. Colonos e besteiros ainda usam os modelos antigos.

## Origem

| Arquivo | Fonte | Licença |
| --- | --- | --- |
| `descartado.glb` (Trapos), `guarda.glb` (Couro de Guarda), `espadachim.glb` (traje do estágio III), `cravo.glb`, `esquecido.glb` (Guarda Esquecido), `bento.glb`, `zita.glb`, `tome.glb` | Roupa, cabelo, armadura e pintura feitos em `art/`, sobre a malha humana e as variações de corpo do MakeHuman (commit `a8bc2d54`) | CC0 |
| `armas.glb` | Feitas em `art/armas.py` | Do projeto |
| Animações | Clipes da KayKit, adaptados ao abrir o jogo por `src/render/retarget.ts` | CC0 |

Nenhum serviço pago nem gerador de imagem entrou no processo.

## Medidas

| Modelo | Triângulos | Malha leve | Texturas | Arquivo |
| --- | --- | --- | --- | --- |
| Trapos da Cerimônia, com peças de classe | até 16.000 | cerca de 7.000 | 1 | 1,11 MB com as peças de classe |
| Couro de Guarda, vestido no estágio II | 15.997 | cerca de 8.200 | 1 | 1,29 MB com as peças de classe, fora do primeiro download |
| Espadachim, estágio III | 15.999 | 9.200 | 1 | 0,88 MB, baixado só ao vestir |
| Cravo, corpo | 20.443 | 9.900 | 1 | 1,16 MB com tudo |
| Cravo, franja que aparece sem a máscara | 1.556 | 770 | a mesma | |
| Cravo, máscara | 1.552 | 690 | a mesma | |
| Guarda Esquecido | 7.999 | 5.167 | 1 | 0,55 MB, em segundo plano |
| Bento, Nona Zita e Tomé | até 11.000 cada | de 5.183 a 6.493 | 1 cada | de 0,55 a 0,63 MB cada, em segundo plano |
| Armas: três espadas, machado de Cravo, cajado, adaga, machado de lenha, dois escudos, espada de vidro, foice e martelo | até 1.820 cada | | 1 cada | 0,60 MB |

As malhas usam os 23 ossos e os nomes da KayKit, sem clipe novo, e mais alguns só de balanço (pálpebras, mechas, abas, chaves e correntes), que os clipes não conhecem. A malha leve entra na qualidade baixa.

| Cena | Chamadas antes | Agora | Triângulos antes | Agora |
| --- | --- | --- | --- | --- |
| Poço, computador | 86 | 89 | 114.575 | 150.563 |
| Cravo, computador | 52 | 50 | 89.360 | 182.046 |
| Poço, celular 844×390 | 71 | 73 | 111.924 | 120.276 |
| Cravo, celular 844×390 | 38 | 36 | 86.303 | 109.785 |

Com os modelos do Guarda e dos moradores, a sala P5 do Poço chegou a 73 chamadas e 190.629 triângulos no computador, e a 71 e 189.550 em 844×390. O Patamar chegou a 116 e 200.815 no computador, e a 84 e 108.492 em 844×390.

As medidas da tabela são com o Guardião, que leva duas peças nas mãos. Em luta, com o Espadachim, faíscas, labaredas e cacos na tela, o computador chegou a 94 chamadas e 208.296 triângulos.

O teto para celular é de 150 chamadas e 250 mil triângulos. Os quadros por segundo em aparelho real ainda não foram medidos: o ambiente de desenvolvimento desenha por software.

O primeiro download soma 11,1 MB, para um teto de 12 MB. O Couro de Guarda, o Guarda Esquecido e os moradores vêm em segundo plano, depois do título, e o traje do estágio III só ao vestir (`LATE`, em `src/render/assets.ts`). Enquanto a roupa não chega, o boneco segue com a anterior.

## Roupas e evolução

Quem começa usa camisa rasgada, corda e pés enfaixados. A armadura veste o corpo inteiro e a classe põe peças por cima; no mesmo lugar, a peça da classe vence. `src/data/wardrobe.ts` decide o modelo e as peças a partir do que o save já guarda: armadura, classe, estágio, caminho e melhoria da arma. O save não mudou.

Cada roupa é um arquivo com os mesmos vértices e várias listas de triângulos (`cinto`, `faixa`, `bainha1`, `bainha2`, `aura`, `vento`, `capuz`, `lenco`, `bainhas`, `ombreira`, `runas`, `fusos`, `luvamao`, `luvapunho`), então vestir ou tirar uma peça não aumenta as chamadas de desenho. O número do grupo vai em `_MASCARA.w`, na ordem de `GRUPOS`, em `art/acabamento.py`. Se um traje ainda não foi baixado, aparece o do estágio anterior.

No jogo de hoje dá para ver Trapos, o Espadachim no estágio I e o Couro de Guarda, na sala P8. Os estágios II e III estão no Estúdio de arte, em "Roupa e evolução", porque a evolução de classe ainda não existe no jogo. A espada de recruta é lisa e ganha gravação acesa a partir de +4.

![Do começo ao estágio III](img/evolucao-espadachim.jpg)

No estágio I, o Mago usa capuz caído e bolsa de papéis, o Assassino usa lenço no rosto e duas bainhas em V, e o Guardião usa ombreira de couro e escudo remendado. Cada um tem arma própria no estilo novo (`arma_cajado`, `arma_adaga`, `arma_machado`, `arma_escudo`, em `art/armas.py`) e um porte: cajado em pé, pontas das adagas para baixo, escudo ao lado do corpo. A mão esquerda tem duas malhas, solta (`mao`) e fechada (`punho`), e o grilhão cobre a emenda. "Mostrar lenço no rosto", nas Opções, tira o lenço do Assassino.

Sobre os Trapos só existem as peças do estágio I; as do II pedem o Couro de Guarda.

A Lâmina Arcana usa uma braçadeira de runas no braço da espada e a Espada de Vidro. O Ceifador de Fios usa colar de fusos, fios soltos na nuca, luvas sem dedos e a Foice de Tecelão. Fora da luta ele leva a foice em pé, em uma mão; no golpe e na guarda a esquerda fecha na haste e a lâmina gira para a frente.

Machados e foice têm o gume modelado em -X, e nos golpes a mão avança para +X. Por isso entram virados meia volta (`ONE_EDGE`, em `src/render/character.ts`).

![As seis classes no primeiro estágio](img/classes-estagio-1.jpg)

## Guarda e moradores

`art/gente.py` monta os quatro. O Guarda Esquecido usa elmo fechado com olhos acesos, meio anel do Conclave, peitoral rasgado que mostra as costelas e um tabardo com o selo riscado; leva espada larga e escudo de torre. Bento usa avental chamuscado e martelo, Nona Zita usa xale, coque preso com um fuso e saia longa, e Tomé usa colete, boina e bolsa atravessada.

`src/render/people.ts` escolhe o modelo. Até o arquivo chegar, ou no visual antigo, aparece o da KayKit; a troca acontece no lugar, sem mexer na luta. De perto, os moradores olham para o herói. Escala, alcance e tempos do Guarda não mudaram.

![Guarda e moradores, novo e antigo](img/guardas-e-moradores.jpg)

## Postura

Parado e andando, os braços pendem ao lado do corpo e a espada fica baixa. Correndo, os cotovelos fecham. Sem escudo, a defesa é com a espada nas duas mãos. Isso acontece ao adaptar os clipes; tempos, alcances e colisões continuam iguais.

## Pegada

Não há ossos de dedo no jogo, então a mão já sai fechada da malha. `Body.grip`, em `art/base.py`, encosta um cabo do raio da arma na palma, na linha dos nós dos dedos, e gira cada falange até tocar nele. Ao adaptar os clipes, a mão esquerda de Cravo segue o eixo do cabo, a dobra do pulso é limitada e o giro da mão é dividido com o antebraço. Andando, Cravo leva o machado nas duas mãos.

## Sensação de vida

`src/render/life.ts` roda depois dos clipes, só nos modelos novos, e segue princípios clássicos da animação: tronco, cabeça e braços chegam em tempos diferentes e passam um pouco do ponto; o golpe arma, exagera e estica; o corpo respira, pisca, olha para o adversário e inclina na arrancada; cabelo, casaco, chaves e correntes são pêndulos com mola. É só imagem: tempo de golpe, alcance e colisão não mudam.

## Luz e efeitos

A referência de nível é uma silhueta grande, corpo escuro e uma cor forte acesa, sem sair do manhwa. Cravo tem pregos e barra do manto em brasa, coroa na máscara e o machado rachado de calor; a brasa sobe quando ele arma o golpe e fica mais forte na fase 2. O Espadachim tem cachecol, bordas douradas e runas na lâmina.

Labareda, estouro e chão rachado são texturas desenhadas em código, em tons duros e com borda de nanquim. Os cacos são uma única malha repetida. O rastro (`src/render/trail.ts`) segue a lâmina de verdade. As grades da arena de Cravo viraram fornalhas. A luz de Cravo e o clarão dos golpes usam lâmpadas que a cena já tinha. "Reduzir clarões" desliga estouro e clarão.

## Como a textura funciona

O canal alfa da pintura diz quanto a cor escolhida na criação tinge aquele ponto; não é transparência. De 0,5 a 1 é tinta; abaixo de 0,5 o ponto tem brilho próprio, como brasa e runas. `_MASCARA` marca pele, cabelo, pano, a máscara e a franja. `_TRACO` guarda a normal suave e a espessura do contorno.

## Fora deste piloto

Colonos, besteiros e os estágios II e III das outras classes ainda não têm modelo novo. Colonos e besteiros continuam nos modelos antigos e destoam ao lado dos novos. O pano tem dois segmentos por aba e não colide com a arma.

![Espadachim](img/espadachim-antes-depois.jpg)

![Cravo](img/cravo-antes-depois.jpg)

![Segunda e terceira versões](img/nivel-antes-agora.jpg)
