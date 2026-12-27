# Decisões de desenvolvimento

As specs estão em [docs/specs](specs/README.md), copiadas do Notion do autor. Este arquivo registra o que a implementação decidiu ou mudou.

## Escopo desta versão (marcos 0 a 5)

- As seis classes no estágio I e os 19 Dons já existem, embora a spec os previsse para o marco 4. Sem isso, o primeiro sorteio não poderia seguir as chances mostradas na tela.
- O refúgio tem Roca, Roda, boneco de treino e três personagens. Loja e troca de classe ficam para depois.
- O Elevador Velho só desce até o Bento instalar a polia; daí em diante escolhe entre o Poço e o Ossuário.

## Combate

- Fora de combate, a esquiva sai ao soltar o botão, para que segurar para correr não custe uma esquiva. Em combate ela sai ao apertar.
- O pesado usa o preparo do leve vezes 1,6 e a recuperação vezes 1,3. Carrega em 550 ms.
- O acúmulo de estados só começa a cair depois de 3 s sem novo acúmulo. O Ceifador soma 20 por golpe, e não 10: com 10, o Corte de Fio quase nunca acontecia.
- Três golpes leves seguidos interrompem um inimigo comum; depois ele resiste por 1,5 s.
- Nas lutas simuladas, o Mago vence Cravo com mais facilidade que as outras classes. Os números não foram ajustados antes de um teste com gente.
- Golpe, projétil, crítico, mira automática e Passo Sombrio exigem linha livre até o corpo do alvo; basta um lado dele à vista. Vale também para os golpes dos inimigos.
- O Ceifador de Fios perde mais nas lutas simuladas, em parte porque o robô o usa mal. Com pesado nas aberturas e Puxão só para se aproximar, ele sobe de 13 para 24 vitórias em 60, ainda sem usar Dívida. Os números esperam um teste com gente.

## Evolução e Ossuário

- O estágio II pede nível 13 e o Fuso Rachado, que cai do Porta-Osso. Limpar tudo uma vez, com a arma em +3, chega ao nível 13 antes da Catraca (há teste para essa conta). Antes pedia 15 e obrigava a repetir salas.
- O estágio III está implementado e testado, mas o Fuso Incandescente é da Fundição, que ainda não existe. No jogo normal ele não é alcançável.
- A forja do Bento vai até +3, com Limalha Fosca. Os degraus seguintes pedem material das próximas zonas.
- A janela da O3 para a arena não foi feita: as duas salas não são vizinhas no mapa.
- Contra a Catraca, em 40 lutas simuladas por classe: Lâmina 31, Assassino 28, Espadachim 23, Guardião 22, Mago 6 e Ceifador 6. O robô joga mal com Mago e Ceifador; os números esperam um teste com gente.
- Inimigo a mais de 15 m usa malha leve e some depois de 34 m. Cada sala do Ossuário só desenha os ossos dela e das vizinhas.

## Revisão de game design, fases e mundo

- Porta-Osso foi de 900 para 1.800 de vida: morria antes de mostrar os golpes.
- Puxão causa 1,6× de dano, e não 0,8×. Com 0,8×, o Ceifador era a classe que mais perdia de Cravo e da Catraca nas lutas simuladas.
- Couro de Guarda passou a 20 de defesa, Trapos dão 10% mais Fios, Colete de Costelas corta 25% dos projéteis e o Carretel de Ferro dá 25%. Com os números antigos, a troca não era percebida.
- O dano extra do Sem Registro começa em 6% e cresce 3% por chefe vencido, até 15%.
- O Rosário de Fichas (O14) e as Agulhas de Nona (O13) ficam antes da Catraca. São itens à parte na sala, para quem já abriu o baú também achar.
- Descansar repõe as facas até 5.
- A forja passa o +N de uma arma para outra por 200 Fios vezes o nível: testar arma nova não joga fora a limalha gasta.
- Arma, armadura, Carretel e Dom não mudam durante a luta. Fora dela, mudam em qualquer lugar.
- Inimigo acordado nasce a mais de 5,4 m da porta de chegada, e as lutas que começavam na sala anterior foram corrigidas; `tests/unit/walk.test.ts` confere isso nas duas zonas.
- Cada sala importante tem uma cena com os objetos, em `FIXED`. Algumas peças do refúgio só aparecem depois de Cravo ou da Catraca (`after`).
- Parede secreta tem um brilho azul frio no rodapé.
- O teste de Cravo usa nível 5, o que se alcança no Poço sem repetir salas.
- Contra a Catraca, com 30 lutas simuladas por classe, o Mago vence 5 e tira em média 49% da vida dela: é a classe mais fraca nessa luta. Espera teste com gente.

## Imagem

- A criação mostra a personagem de frente e deixa girar, a pedido de quem testou; a ideia original era nunca mostrar o rosto.
- Os personagens KayKit são de cabeça grande. No carregamento, a cabeça cai para 64%, as pernas crescem e a capa fica mais estreita. Continuam estilizados, sem parecer infantis.
- O herói, Cravo, os inimigos comuns e os moradores têm modelo próprio, adulto. Em Opções dá para voltar ao visual antigo.
- Escala, alcance, colisão, tempos e saves não mudaram com os modelos novos. Os movimentos dos modelos novos vêm de uma biblioteca de corpo humano adulto (Mesh2Motion, CC0), porque os da KayKit, feitos para perna curta, saíam estranhos no adulto.
- Movimento busca sensação de vida, não realismo: sobreposição, exagero e pano com atraso vêm de uma camada por cima dos clipes (`src/render/life.ts`).
- O nível de acabamento veio de referências em blocos trazidas por quem testou; delas ficaram silhueta, brilho, luz no chão e tamanho dos efeitos. O estilo continua manhwa.
- Dois acabamentos no mesmo modelo: manhwa (sombra em planos, padrão) e suave (sombra contínua).
- Modelo antigo só aparece no visual antigo. O prólogo e a entrada em cada zona esperam os modelos novos chegarem, por até 8 segundos; passado esse tempo, a zona abre, quem falta aparece como vulto e troca no lugar. Se a rede falhar, o jogo tenta de novo depois de 2, 5 e 15 segundos.
- Os bonecos antigos (1,2 MB) só são baixados por quem escolhe o visual antigo ou compara no Estúdio.
- O instante do impacto de cada animação foi medido pela velocidade da arma no clipe. A regra manda no tempo; o gesto se estica em volta dela.
- Cada arma tem três golpes leves, um pesado e um crítico próprios, e cada golpe de inimigo tem o seu gesto (`src/data/moves.ts`).
- Cada sala desenha só o que tem linha livre até ela.

## Roupas

- As seis classes têm a peça do estágio I. A cor dela é a da classe, apagada; a cor escolhida pelo jogador segue na calça e na camisa.
- O Couro de Guarda (defesa 20) entrou na sala P8 do Poço, para a roupa mudar antes do primeiro chefe.
- No estágio II cada caminho tem silhueta e cor de brilho próprias, por cima do Couro de Guarda. Sobre os Trapos, a peça do estágio I vale só até a primeira evolução: do estágio II em diante os Trapos vestem como o Couro de Guarda, para a cena de evolução sempre mostrar roupa nova. É só imagem, a defesa não muda.
- O estágio III muda a silhueta inteira, de costas principalmente, e o nome do caminho no save não muda.
- As armaduras do Ossuário usam os códigos `arm_cinzas`, `arm_costelas` e `arm_treino`. O Manto de Cinzas e o Colete de Costelas já são itens da zona; as Faixas de Treino continuam só com aparência, até o Mestre Ivo existir.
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

## História e textos

- As falas aceitam respostas (`choices` em `src/data/dialogues.ts`). Com `stay`, a pergunta volta sem a opção já usada; a última opção é sempre a de sair.
- O objetivo atual e o resumo da história saem do save (`src/sim/story.ts`), sem campo novo. O objetivo aparece na pausa e em um aviso ao entrar na zona ou quando muda.
- O Guia (`src/data/guide.ts`) explica as palavras do jogo. Palavra nova entra nele.
- A primeira morte leva três anos no mundo: decisão desta revisão, para dar peso à busca de Aurel. Está na página 02.
- A apresentação dos chefes dura o tempo de leitura das falas, e qualquer botão pula.
