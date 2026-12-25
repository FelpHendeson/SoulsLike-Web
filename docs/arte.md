# Arte dos personagens

Etapa atual: pilotos do Descartado, do Espadachim e do Cravo. Os outros personagens esperam a aprovação da direção.

## Origem

| Arquivo | Fonte | Licença |
| --- | --- | --- |
| `descartado.glb`, `espadachim.glb`, `cravo.glb` | Roupa, cabelo, armadura e pintura feitos em `art/`, sobre a malha humana e as variações de corpo do MakeHuman (commit `a8bc2d54`) | CC0 |
| `armas.glb` | Feitas em `art/armas.py` | Do projeto |
| Animações | Clipes da KayKit, adaptados ao abrir o jogo por `src/render/retarget.ts` | CC0 |

Nenhum serviço pago nem gerador de imagem entrou no processo.

## Medidas

| Modelo | Triângulos | Malha leve | Texturas | Arquivo |
| --- | --- | --- | --- | --- |
| Descartado | 15.999 | 6.726 | 1 | 0,70 MB |
| Espadachim | 16.000 | 8.517 | 1 | 0,87 MB |
| Cravo, corpo | 18.964 | 9.896 | 1 | 1,16 MB com tudo |
| Cravo, franja que aparece sem a máscara | 1.610 | 774 | a mesma | |
| Cravo, máscara | 1.424 | 684 | a mesma | |
| Espada e machado | 732 e 1.168 | | 1 cada | 0,17 MB |

As malhas usam os 23 ossos e os nomes da KayKit, sem clipe novo, e mais alguns só de balanço (pálpebras, mechas, abas, chaves e correntes), que os clipes não conhecem. A malha leve entra na qualidade baixa.

| Cena | Chamadas antes | Agora | Triângulos antes | Agora |
| --- | --- | --- | --- | --- |
| Poço, computador | 86 | 86 | 114.575 | 150.830 |
| Cravo, computador | 52 | 47 | 89.360 | 177.492 |
| Poço, celular 844×390 | 71 | 71 | 111.924 | 121.128 |
| Cravo, celular 844×390 | 38 | 34 | 86.303 | 110.863 |

Em luta, com faíscas, labaredas e cacos na tela, o computador chegou a 94 chamadas e 213.513 triângulos.

O teto para celular é de 150 chamadas e 250 mil triângulos. Os quadros por segundo em aparelho real ainda não foram medidos: o ambiente de desenvolvimento desenha por software.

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

Guardas, outras classes e moradores continuam nos modelos antigos e destoam ao lado dos novos. O pano tem dois segmentos por aba e não colide com a arma.

![Espadachim](img/espadachim-antes-depois.jpg)

![Cravo](img/cravo-antes-depois.jpg)

![Segunda e terceira versões](img/nivel-antes-agora.jpg)
