# 17. Arsenal e Dons novos

Continuação das páginas 05 e 06. As mesmas fórmulas, os mesmos espaços, a mesma forja.

## Quatro famílias de armas novas

| Família | Base | Escala | Atributo | Aviso | Ativo | Recup. | Alcance | Fôlego leve / pesado | Multiplicador dos leves | Pesado / carregado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Lança | 68 | 1,00 | Força ou Destreza, o maior | 260 | 110 | 430 | 3,8 | 14 / 28 | 1,0 · 1,0 · 1,2 | 1,8 / 2,6 |
| Besta | 70 | 1,05 | Destreza | 260 | projétil 24 m/s | 640 | 18 | 11 / 26 | 1,0 · 1,0 · 1,2 | 2,0 / 3,0 |
| Grimório | 48 | 1,15 | Espírito | 230 | projétil 16 m/s | 410 | 12 | 10 / 24 | 1,0 · 1,0 · 1,2 | 1,9 / 2,8 |
| Manoplas | 33 | 1,05 | Força | 110 | 80 | 180 | 1,5 | 7 / 20 | 1,0 · 1,0 · 1,0 · 1,3 | 2,0 / 2,8 |

Manoplas têm quatro golpes leves e causam 0,7 da postura-base. A lança bloqueia 50%. A besta não tem munição contada: a recarga é a recuperação. O Grimório corrige a mira em até 12 graus.

**Animações, já existentes nos pacotes:** lança usa `2H_Melee_Attack_Stab`, `2H_Melee_Attack_Slice` e `2H_Melee_Idle`; besta usa `2H_Ranged_Aiming`, `2H_Ranged_Shoot` e `2H_Ranged_Reload`; grimório usa `Spellcasting`, `Spellcast_Raise` e `Spellcast_Summon`, este vindo do pacote de esqueletos; manoplas usam `Unarmed_Melee_Attack_Punch_A`, `Unarmed_Melee_Attack_Punch_B` e `Unarmed_Melee_Attack_Kick`. Besta, varinha e livro têm modelo pronto; lança e manoplas são feitas em código.

## Armas novas

| ID | Arma | Família | Base | Efeito | Onde |
| --- | --- | --- | --- | --- | --- |
| lan\_cerca | Vara de Cerca | Lança | 68 | Nenhum | Início do Lanceiro; loja após Cravo |
| lan\_rodo | Rodo e Balde | Lança | 64 | Pesado deixa o chão molhado: 25% mais lento por 4 s | Academia, A15 |
| lan\_posto | Lança do Posto | Lança | 71 | 12% mais dano parado há 1 s | Norte, G3 |
| bes\_vigia | Besta de Vigia | Besta | 70 | Nenhum | Início do Caçador; loja após Cravo |
| bes\_carteiro | A Mensageira | Besta | 67 | Primeiro tiro em cada inimigo causa 40% a mais | Loja após Bruma |
| bes\_sino | Quebra-Vitral | Besta | 73 | Pesado estilhaça em 2 m, 0,5× | Catedral, C6 |
| gri\_nomes | Caderno de Nomes | Grimório | 48 | Nenhum | Início do Evocador; loja após Catraca |
| gri\_indice | Índice Proibido | Grimório | 46 | Estados acumulam 25% mais rápido | Academia, A6 |
| gri\_assinatura | Assinatura | Grimório | 50 | Eco ativo dá 8% de dano | Chefe Bruma |
| man\_faixas | Faixas de Oleiro | Manoplas | 33 | Nenhum | Início do Lutador; loja após Cravo |
| man\_torno | Torno | Manoplas | 32 | Quebrar postura devolve 25 de Fôlego | Fôrma 1.000, com Bento |
| man\_sinos | Sinos Mudos | Manoplas | 35 | Quarto golpe causa 15 de postura a mais | Catedral, C9 |
| esp\_branco | Fôlego Branco | Espada | 65 | Golpes acumulam 7 de Gelo | Chefe Último Inverno |
| ada\_alfinete | Alfinete de Gravata | Adagas | 37 | Golpe pelas costas acumula 25 de Veneno | Névoa, N14 |
| ada\_navalha | Dados e Navalha | Adagas | 38 | Cada golpe tem 10% de chance de causar o dobro e 10% de causar metade | Início do Apostador |
| caj\_cetro | Cetro Nota Mil | Cajado | 47 | Não repetir a mesma ação 3 vezes dá 10% de dano | Chefe Valência |
| edo\_cartorio | Peso de Papel | Espadão | 100 | Pesado remove reforços do alvo | Loja após Bruma |
| foi\_ceifa | Lua de Feno | Foice | 85 | Acertar 2 alvos de uma vez cura 2% | Loja após Valência |

Preços na loja: após Cravo, 600; após Catraca, 1.500; após Bruma, 3.000; após Valência, 4.000. Total do jogo: 36 armas, mais as de Fenda.

### Armas de Fenda

Montadas no sorteio: uma família, a base da família com 4% a mais, um efeito de uma lista de 12 e uma Essência já no valor máximo. O nome sai de duas listas, *objeto* e *de quê*: "Alicate do Domingo", "Farol de Ninguém".

Efeitos: eco do último golpe do combo a 30%; 10 de Queimadura no pesado; 10 de Gelo no pesado; 12% de dano contra elites; 12% contra comuns; aparo dá 10 de Energia; esquiva perfeita causa 0,6×; 8% de velocidade de ataque; pesado custa 25% menos Fôlego; cura de 1% por aparo; 10% mais dano à noite, valendo nas salas escuras; crítico espalha o estado do alvo.

## Armaduras novas

| ID | Armadura | Defesa | Efeito | Onde |
| --- | --- | --- | --- | --- |
| arm\_casaca | Casaca de Fiscal | 17 | Percebem você 25% mais perto | Névoa, N7 |
| arm\_toga | Toga de Monitoria | 15 | Técnicas custam 5% menos | Academia, A7 |
| arm\_uniforme | Uniforme Emprestado | 14 | Calouros só atacam se forem atacados | Lia, ao fim da missão |
| arm\_posto | Capa do Posto | 23 | Metade do acúmulo de Gelo; aparo dá 5 de Fôlego | Chefe Último Inverno |
| arm\_faixas | Faixas de Treino | 12 | Esquiva custa 8% menos | Mestre Ivo, 2.500 Fios |
| arm\_mil | Remendo de Mil | 19 | 2% de vida por tipo de Eco, até 14% | Nona Zita, 10 tipos de Eco |

**Bônus de conjunto** com arma e armadura do mesmo lugar: Fiscal e Peso de Papel, 10% contra reforçados; Posto e Lança do Posto, bloqueio 10% melhor; Avental de Forja e Meia Bigorna, Queimadura 20% mais rápida; Costelas e Fêmur Longo, 1 Eco extra por descanso sem custo.

## Carretéis novos

| ID | Carretel | Efeito | Onde |
| --- | --- | --- | --- |
| car\_ouvido | do Ouvido | Mostra a direção de ataques fora da tela 300 ms antes | Névoa, N5 |
| car\_nota | da Nota | Técnica diferente da anterior: 10% de dano | Academia, A4 |
| car\_norte | do Norte | Aparo com vida cheia causa 50% mais postura | Norte, G8 |
| car\_mistura | da Mistura | Reações causam 25% a mais | Loja após Bigorna, 3.000 |
| car\_companhia | da Companhia | Ecos duram 6 s a mais | Loja após Catraca, 1.500 |
| car\_coro | do Coro | Barra de Canto enche 20% mais rápido | Loja após Bruma, 3.500 |
| car\_dois | de Dois Fios | Técnicas da subclasse vão a 90% | Loja após Valência, 5.000 |
| car\_torto | Torto | Areia e Ataque de esquiva causam 40% a mais | Mestre Ivo, 2.000 |

## Dons novos

Mais 17, com as mesmas chances por ranque da página 05: C 50%, B 30%, A 14%, S 5%, SSS 1%. Só muda a divisão dentro de cada ranque. Total: 36, sem contar os 10 Tecidos.

| ID | Dom | Ranque | Tipo | Efeito |
| --- | --- | --- | --- | --- |
| pe\_frio | Pé Frio | C | Passivo | Estados acumulam 20% mais devagar em você |
| bolso\_fundo | Bolso Fundo | C | Passivo | Itens rápidos carregam 50% a mais |
| teimoso | Teimoso | C | Passivo | 4% de dano por morte seguida no mesmo chefe, até 12% |
| maos\_de\_oleiro | Mãos de Oleiro | B | Passivo | Refeições e óleos têm 30% mais efeito |
| dois\_tempos | Dois Tempos | B | Passivo | O primeiro golpe leve depois de um pesado sai na metade do tempo |
| semente | Semente de Espinho | B | Ativo, 30 | Planta que prende por 1,5 s e causa 1,6× (15) |
| lanterna | Lanterna Interior | B | Passivo | Itens e segredos próximos brilham; 5% de dano em sala escura |
| gosto\_de\_ferro | Gosto de Ferro | A | Passivo | Golpes acertados curam 0,6% da vida; metade em técnicas |
| porta\_de\_bolso | Porta de Bolso | A | Ativo, 40 | Abre duas portas a até 12 m por 8 s; você e os seus golpes passam |
| segunda\_voz | Segunda Voz | A | Passivo | Depois de uma técnica, o próximo golpe leve causa 60% a mais |
| pesponto | Pesponto | A | Ativo, 45 | Costura o alvo ao chão: 2 s em comuns, 0,8 s em chefes, 1,5× (25) |
| maestro | Maestro | S | Passivo | Pode ter mais um Eco e o dano deles sobe 20% |
| olho\_adiante | Olho Adiante | S | Passivo | Vê a sombra do golpe inimigo 250 ms antes do aviso |
| mao\_vazia | Mão Vazia | S | Ativo, 55 | Toma a arma do alvo por 8 s: ele luta com 40% menos dano; você ganha 20% |
| fornalha | Fornalha no Peito | S | Passivo | Energia cheia dá 18% de dano; gastar solta 0,8× em 3 m |
| nome\_em\_branco | Nome em Branco | SSS | Passivo | Equipa um segundo Dom, de ranque C, B ou A |
| fim\_de\_expediente | Fim de Expediente | SSS | Ativo, 100 | O tempo para por 3 s. Todo o dano feito nesse período cai de uma vez, no máximo 9,0× |

*Olho Adiante* e *Maestro* são fortes para quem está aprendendo. Estão acima de A de propósito.

## Distribuição de classe na Roda, com tudo liberado

| Grupo | Classes | Chance por carta |
| --- | --- | --- |
| Base | Espadachim, Mago, Assassino, Guardião, Lanceiro, Caçador, Evocador, Lutador | 11% cada, 88% no total |
| Únicas | Lâmina Arcana, Ceifador de Fios, Devorador, Apostador | 3% cada, 12% no total |
| Oculta | Sem-Classe | Não sai |

**Regra para versões parciais:** cada classe tem `enabled` e `weight` nos dados. O sorteio usa só as ligadas e refaz a proporção; a tela mostra o resultado dessa conta. Com quatro classes base ligadas, cada uma vale 25%. Com as seis da página 04 e os pesos de lá, valem 22,5% e 5%.
