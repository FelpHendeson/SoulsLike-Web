# 05. A Roda: sorteio de classe e Dons

## Princípios

1. O jogador **escolhe entre cartas**. A sorte propõe, o jogador decide.
2. As chances aparecem na tela da Roda, em números.
3. Fichas só se ganham jogando. **Não existe compra com dinheiro**, nem espaço para ela.
4. Um Dom raro muda o estilo e facilita algumas coisas. Nenhum chefe exige um.
5. O resultado é gravado antes da animação. Fechar a página não refaz o sorteio.

## Primeiro sorteio, no fim do prólogo

- A Roda mostra **3 cartas**. Cada uma traz uma classe e um Dom. O jogador fica com uma.
- As três classes são diferentes entre si.
- Uma nova tentativa grátis: descarta as três e sorteia outras três. A segunda mão é definitiva.
- Se ainda faltar a classe desejada, Nona Zita permite trocar, logo depois do primeiro chefe.

## Chances de classe, por carta

| Classe | Chance |
| --- | --- |
| Espadachim, Mago, Assassino, Guardião | 22,5% cada |
| Lâmina Arcana, Ceifador de Fios | 5% cada |

Esta tabela vale enquanto existirem só estas seis classes. Com as classes da página 13 ligadas, valem os pesos da página 17. O sorteio usa apenas classes com `enabled` nos dados e refaz a proporção entre elas.

Para manter três classes diferentes, sortear em sequência, retirando a classe já tirada e recalculando as proporções.

## Trocar de classe

No refúgio, com Nona Zita, depois de Cravo:

- **Troca direta:** 1 Ficha, para qualquer classe base ou para uma única já descoberta.
- **Giro de classe:** 1 Ficha, uma carta com as chances acima. Uma classe única é garantida no 12º giro sem uma. Pode recusar o resultado, mas a Ficha é gasta. A classe tirada fica descoberta para sempre.

Ao assumir uma classe pela primeira vez, o jogador recebe a arma inicial dela, já com a mesma melhoria da arma em uso. Os 2 pontos de atributo iniciais valem só no prólogo, e a primeira redistribuição de atributos depois de uma troca é grátis.

## Dons

Um Dom equipado por vez. Os outros ficam guardados e podem ser trocados em qualquer Roca. Passivos funcionam sempre; ativos ocupam um dos 4 espaços de habilidade.

| Ranque | Chance | Dons |
| --- | --- | --- |
| C, Comum | 50% | 5 |
| B, Raro | 30% | 5 |
| A, Épico | 14% | 4 |
| S, Lendário | 5% | 3 |
| SSS, Único | 1% | 2 |

Dentro do ranque, a chance é igual entre os Dons.

**Garantia, no Giro de Dom do refúgio:** A ou melhor no máximo a cada 10 giros; S ou melhor no máximo a cada 40. Tirar S ou SSS zera os dois contadores; tirar A zera só o primeiro. Os contadores aparecem na tela.

| ID | Dom | Ranque | Tipo | Efeito |
| --- | --- | --- | --- | --- |
| casca | Casca Grossa | C | Passivo | 8% menos dano recebido |
| folego\_fundo | Fôlego Fundo | C | Passivo | 15 de Fôlego máximo e 10% de recuperação |
| mao\_leve | Mão Leve | C | Passivo | 15% mais Fios |
| sede | Sede | C | Passivo | O Cantil cura 15% a mais |
| faisca | Faísca | C | Ativo, 15 | Projétil de 1,2× (10) com 30 de Queimadura |
| passo\_gato | Passo de Gato | B | Passivo | Esquiva custa 20% menos e percorre 0,6 m a mais |
| segunda\_pele | Segunda Pele | B | Passivo | O primeiro golpe recebido depois de 20 s sem dano é anulado |
| elo | Elo | B | Passivo | Aparos causam 50% mais postura |
| lobo | Lobo de Fumaça | B | Ativo, 40 | Um lobo luta por 15 s, 0,5× por mordida, uma por segundo |
| relogio | Relógio de Bolso | B | Ativo, 35 | Inimigos em 6 m ficam 40% mais lentos por 4 s (chefes: 15%) |
| sangue\_frio | Sangue-Frio | A | Passivo | Esquiva perfeita garante que o próximo golpe cause 50% a mais |
| eco\_golpe | Eco do Golpe | A | Passivo | 20% de chance de repetir um golpe com 60% do dano |
| punho | Punho do Gigante | A | Ativo, 50 | Punho espectral, 3,0× (70) em 3 m |
| boticario | Boticário | A | Passivo | O Cantil também dá 30 de Energia e tem 1 carga a mais |
| segunda\_chance | Segunda Chance | S | Passivo | Uma vez por descanso, um golpe fatal deixa você com 1 de vida e invulnerável por 1,5 s |
| copista | Copista | S | Ativo, 60 | Repete a última técnica usada por um inimigo a até 15 m, com 2,5× (40) |
| gravidade | Queda Livre | S | Ativo, 55 | Ergue inimigos leves e os derruba em 5 m, 3,0× (60) |
| sem\_registro | Sem Registro | SSS | Passivo | Ao morrer, 50% dos Fios ficam com você. 6% mais dano, e outros 3% por chefe vencido, até 15% |
| devolucao | Devolução | SSS | Ativo, 70 | Por 1,2 s anula todo dano e devolve o dobro do que receberia, no máximo 8,0×, em 6 m |

**Repetidos** sobem o Dom em +1, até +3. Cada nível aumenta em 15% o valor principal do efeito. Um repetido já em +3 devolve 500 Fios.

Mais 17 Dons, com as mesmas chances por ranque, estão na página 17. Os Dons Tecidos estão na 14.

## De onde vêm as Fichas

Conta das quatro primeiras zonas criadas. A conta completa, com 42 Fichas nas zonas e mais 14 em Fendas e Tarefas, está na página 15.

| Fonte | Fichas |
| --- | --- |
| Cravo, Catraca, Bigorna e Aurel | 3 cada, 12 no total |
| Quatro elites | 1 cada, 4 no total |
| Baús, 2 por zona | 8 no total |
| **Total por campanha** | **24** |

Simulação de 100 mil campanhas com 24 Giros de Dom e a garantia ligada: 77% tiram pelo menos um Dom S ou SSS; 21% tiram um SSS.

## Giro múltiplo

Gastar 3 Fichas de uma vez mostra três Dons e o jogador fica com **todos**. É só conveniência; as chances são as mesmas.

## Animação

1. A Roda é uma roda de fiar vertical, com setores coloridos por ranque. O jogador puxa a alavanca, com botão, toque ou arrasto.
2. Gira de 1,6 a 2,8 s, com estalos que desaceleram. Depois do primeiro giro, um toque pula.
3. Pista de ranque nos últimos 500 ms: a cor do fio. C cinza, B azul, A roxo, S dourado, SSS branco com o som do mundo sumindo.
4. A carta vira e a Janela anuncia ranque, nome e efeito. S e SSS ganham um painel de tela cheia de 1,5 s.
5. Com a opção de reduzir clarões, a pista usa símbolo e som.

## Implementação

- Gerador com semente própria por save (`mulberry32`). O estado do gerador e os contadores fazem parte do save.
- Ordem obrigatória: validar Ficha, sortear, aplicar resultado, gravar, animar.
- As chances ficam em `src/data/wheel.ts`, e a tela lê do mesmo arquivo. Nunca escrever a porcentagem em dois lugares.
