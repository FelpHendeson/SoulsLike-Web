# Decisões de desenvolvimento

As specs ficam no Notion do autor e não foram copiadas para cá, porque este repositório é público. Este arquivo registra o que a implementação decidiu ou mudou.

## Escopo desta versão (marcos 0 a 3)

- As seis classes no estágio I e os 19 Dons já existem, embora a spec os previsse para o marco 4. Sem isso, o primeiro sorteio não poderia seguir as chances mostradas na tela.
- O refúgio tem Roca, Roda, boneco de treino e três personagens. Forja, loja, troca de classe e evolução ficam para depois.
- O Elevador Velho só desce.

## Combate

- Fora de combate, a esquiva sai ao soltar o botão, para que segurar para correr não custe uma esquiva. Em combate ela sai ao apertar.
- O pesado usa o preparo do leve vezes 1,6 e a recuperação vezes 1,3. Carrega em 550 ms.
- O acúmulo de estados só começa a cair depois de 3 s sem novo acúmulo. O Ceifador soma 20 por golpe, e não 10: com 10, o Corte de Fio quase nunca acontecia.
- Três golpes leves seguidos interrompem um inimigo comum; depois ele resiste por 1,5 s.
- Nas lutas simuladas, o Mago vence Cravo com mais facilidade que as outras classes. Os números não foram ajustados antes de um teste com gente.
- Golpe, projétil, crítico, mira automática e Passo Sombrio exigem linha livre até o corpo do alvo; basta um lado dele à vista. Vale também para os golpes dos inimigos.
- O Ceifador de Fios perde mais nas lutas simuladas, em parte porque o robô o usa mal. Com pesado nas aberturas e Puxão só para se aproximar, ele sobe de 13 para 24 vitórias em 60, ainda sem usar Dívida. Os números esperam um teste com gente.

## Imagem

- A criação mostra a personagem de frente e deixa girar, a pedido de quem testou; a ideia original era nunca mostrar o rosto.
- Os personagens KayKit são de cabeça grande. No carregamento, a cabeça cai para 64%, as pernas crescem e a capa fica mais estreita. Continuam estilizados, sem parecer infantis.
- O herói, Cravo, os inimigos comuns e os moradores têm modelo próprio, adulto. Em Opções dá para voltar ao visual antigo.
- Escala, alcance, colisão, tempos e saves não mudaram com os modelos novos. Os clipes são os mesmos: `src/render/retarget.ts` recalcula quadril, pernas e a mão esquerda no cabo para a perna mais longa.
- Movimento busca sensação de vida, não realismo: sobreposição, exagero e pano com atraso vêm de uma camada por cima dos clipes (`src/render/life.ts`).
- O nível de acabamento veio de referências em blocos trazidas por quem testou; delas ficaram silhueta, brilho, luz no chão e tamanho dos efeitos. O estilo continua manhwa.
- Dois acabamentos no mesmo modelo: manhwa (sombra em planos, padrão) e suave (sombra contínua).
- Os inimigos sem modelo novo aparecem ao lado dos novos em proporção antiga. É esperado nesta etapa.
- O instante do impacto de cada animação foi medido pela velocidade da arma no clipe.
- Cada sala desenha só o que tem linha livre até ela.

## Roupas

- As seis classes têm a peça do estágio I. A cor dela é a da classe, apagada; a cor escolhida pelo jogador segue na calça e na camisa.
- O Couro de Guarda (defesa 14) entrou na sala P8 do Poço, para a roupa mudar antes do primeiro chefe.
- No estágio II cada caminho tem silhueta e cor de brilho próprias, por cima do Couro de Guarda. Sobre os Trapos continua a peça do estágio I.
- O estágio III muda a silhueta inteira, de costas principalmente, e o nome do caminho no save não muda.
- As armaduras do Ossuário usam os códigos `arm_cinzas`, `arm_costelas` e `arm_treino`. Só têm aparência; defesa e lugar entram com a zona.
- A armadura muda o corpo e a classe assina por cima. A aparência sai do que o save já guarda.
- O gume dos machados de Cravo e do Guardião foi virado para o lado do golpe. É só imagem: alcance e tempo não mudaram.
- O menu do personagem mostra o boneco girando. As janelas altas agora rolam dentro da tela do celular.
- O cenário novo troca só a imagem: as peças têm as medidas das antigas e a colisão não mudou. O antigo volta no visual antigo e só é baixado nessa hora.
- O Patamar tem peças próprias, baixadas depois do título para não pesar no primeiro download. A Roda da Nona Zita não gira mais: está quebrada e só balança.

## Dados preparados para crescer

- Cada classe tem `enabled` e `weight`; o sorteio refaz as chances entre as ligadas.
- O save aceita quatro estágios por classe, tem número de versão e uma tabela de migrações.

## Ferramentas

- `@playwright/test` está fixo na 1.63.0, a versão do navegador disponível no ambiente de desenvolvimento.
