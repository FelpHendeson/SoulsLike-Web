# 07. Inimigos e chefes

Os inimigos, elites e chefes da Névoa, da Academia, do Norte e do Fuso Infinito estão na página 15.

## Regras de leitura

- Todo ataque tem três fases: **aviso**, **ativo** e **recuperação**. O aviso de um golpe leve inimigo dura no mínimo 400 ms, e o de um pesado, no mínimo 700.
- Golpes que se defendem mostram um brilho branco no início do aviso. Os indefensáveis mostram um losango vermelho e tocam um som grave.
- O inimigo pode girar para seguir o jogador só na primeira metade do aviso, no máximo 180 graus por segundo.
- **Fichas de ataque:** no máximo 2 inimigos corpo a corpo e 1 à distância atacam ao mesmo tempo. Os outros cercam e andam de lado a 3 a 5 m.
- Nenhum inimigo ataca fora da tela sem um som de aviso 500 ms antes.
- Nenhum inimigo sai da sala de origem por mais de 12 m. Depois disso, volta e recupera a vida.

## Comportamento comum

`parado → percebe → persegue → posiciona → avisa → ataca → recupera → posiciona`, com `quebrado`, `atingido`, `volta` e `morto` como saídas. Visão: 12 m em cone de 110 graus, com linha livre. Audição: 5 m para corrida, 8 m para combate. Ao perceber, avisa companheiros a até 6 m.

## Inimigos comuns

Ataque já é o valor bruto. O dano final passa pela fórmula da página 03.

| ID | Nome | Zona | Vida | Defesa | Postura | Ataque leve / pesado | Vel. m/s | Fios | Modelo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| colono | Colono do Poço | Poço | 110 | 5 | 30 | 90 / 130 | 2,6 | 35 | Skeleton\_Minion com trapos |
| besteiro | Besteiro de Vigia | Poço | 80 | 5 | 20 | 85 / – | 2,8 | 45 | Skeleton\_Rogue e besta |
| guarda | Guarda Esquecido | Poço | 190 | 15 | 55 | 105 / 145 | 2,4 | 80 | Knight dessaturado e escudo |
| ossario | Ossário | Ossuário | 150 | 15 | 35 | 130 / 175 | 3,0 | 90 | Skeleton\_Minion e lâmina |
| lanceiro | Lanceiro de Costela | Ossuário | 210 | 25 | 50 | 145 / 195 | 2,8 | 130 | Skeleton\_Warrior e lança |
| acolita | Acólita da Contagem | Ossuário | 130 | 15 | 25 | 135 / 180 | 2,4 | 140 | Skeleton\_Mage |
| forjado | Forjado | Fundição | 290 | 35 | 60 | 180 / 245 | 2,8 | 230 | Skeleton\_Warrior com emissão laranja |
| fagulha | Fagulha | Fundição | 110 | 20 | 15 | 160 / – | 4,2 | 110 | Procedural: brasa com 4 patas |
| capataz | Capataz | Fundição | 420 | 45 | 85 | 195 / 265 | 2,5 | 320 | Barbarian e machado grande |
| sorteado | Sorteado | Catedral | 430 | 60 | 65 | 255 / 350 | 3,4 | 480 | Rogue, Mage ou Knight com véu branco |
| inquisidor | Inquisidor | Catedral | 590 | 70 | 95 | 270 / 380 | 2,7 | 680 | Knight branco e dourado, espadão |
| corista | Corista | Catedral | 330 | 48 | 40 | 245 / 330 | 2,6 | 600 | Mage branco, flutuando |

### Golpes

| ID | Golpe | Aviso | Ativo | Recup. | Alcance | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| colono | Agarrão torto | 650 | 150 | 900 | 1,8 | Ensina a esquivar |
| colono | Queda de corpo | 900 | 250 | 1.300 | 2,8 | Pesado; cai no chão ao errar |
| besteiro | Virote | 900 | projétil 16 m/s | 1.400 | 15 | Recua se o jogador chegar a 4 m |
| guarda | Corte e contracorte | 550 / 450 | 130 | 850 | 2,3 | Dois leves; o segundo ensina o aparo |
| guarda | Empurrão de escudo | 750 | 150 | 900 | 1,8 | Pesado. Anda com a guarda alta |
| ossario | Três cortes | 500 / 400 / 600 | 120 | 900 | 2,1 | O terceiro atrasa |
| ossario | Remontar | – | – | – | – | Volta uma vez, com 40% de vida, após 4 s, se não morrer por pesado, técnica ou crítico |
| lanceiro | Estocada longa | 650 | 120 | 800 | 4,0 | Esquivar para o lado |
| lanceiro | Varrida | 850 | 200 | 1.100 | 3,4 | Pesado, arco de 180 graus |
| acolita | Três ossos | 800 | projétil 11 m/s | 1.200 | 14 | Um a cada 250 ms, com leve correção |
| acolita | Bênção | 1.600 | – | 1.000 | 8 | Dá 20% de dano a um aliado por 8 s; interrompível |
| forjado | Malho duplo | 600 / 700 | 150 | 1.000 | 2,4 | Deixa brasa no chão por 3 s |
| forjado | Vapor | 900 | 600 | 1.200 | 3,0 | Indefensável, em cone |
| fagulha | Salto | 450 | 300 | 700 | 5,0 | Explode ao morrer: 2,5 m após 700 ms |
| capataz | Giro de corrente | 1.000 | 900 | 1.300 | 4,2 | Pesado; ficar colado evita |
| capataz | Racha-chão | 950 | 200 | 1.200 | 6,0 em linha | Pesado |
| sorteado | Conjunto por arma | 450 a 700 | 120 | 700 | varia | Usa um golpe das classes do jogador; sabe esquivar 1 vez a cada 6 s |
| inquisidor | Sentença em três | 700 / 550 / 900 | 160 | 1.100 | 3,3 | O último é pesado |
| inquisidor | Selo | 1.000 | 300 | 1.200 | 5,0 | Indefensável, círculo no chão |
| corista | Feixe | 1.100 | 1.400 | 1.300 | 15 | Gira a 35 graus por segundo |
| corista | Coro | 1.500 | – | 1.200 | 10 | Protege aliados com 60 de vida extra; interrompível |

## Elites

Uma vez por campanha. Barra de vida pequena com nome.

| ID | Nome | Vida | Defesa | Postura | Ataque leve / pesado | O que muda | Prêmio |
| --- | --- | --- | --- | --- | --- | --- | --- |
| porta-osso | Porta-Osso | 1.800 | 25 | 110 | 170 / 260 | Skeleton\_Warrior 1,3×; carrega o Fuso nas costas. Investida de 8 m que o prende na parede por 2 s | Fuso Rachado, Fêmur Longo, 1 Ficha, 600 Fios |
| mestre-malho | Mestre-Malho | 1.500 | 40 | 140 | 220 / 340 | Barbarian 1,25×; aquece o malho e ganha alcance; esfria se for aparado duas vezes | Pavio e Cera, 1 Ficha, 1.300 Fios |
| cardeal | Cardeal Othon | 2.700 | 62 | 130 | 310 / 450 | Mage; teleporta e gira uma mini-roda que decide entre feixe, selos ou reforço | Eixo Partido, 1 Ficha, 3.500 Fios |
| sorteado-s | Sorteada Rank S | 2.600 | 62 | 120 | 310 / 460 | Rogue\_Hooded; usa Passo Sombrio e Leque; opcional | 1 Ficha, 3.200 Fios |

## Chefes

**Regras:** barra na base da tela com nome e título; entrada em painel de manhwa de até 4 s, pulável depois da primeira vez; mudança de fase com pausa de 1,5 s, sem invulnerabilidade escondida; nenhum golpe tira mais de 60% da vida de um jogador na curva esperada. Na chegada, ataque leve mata em cerca de 4 golpes e pesado em cerca de 2,6.

| ID | Chefe | Vida | Defesa | Postura | Ataque leve / pesado | Fios | Duração alvo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cravo | Cravo, o Carcereiro que Não Subiu | 2.200 | 10 | 120 | 150 / 245 | 900 | 60 s |
| catraca | Sóror Catraca, a que Conta | 4.300 | 25 | 150 | 200 / 320 | 3.000 | 100 s |
| bigorna | Bigorna, a Forja que Anda | 6.200 | 40 | 220 | 260 / 420 | 6.500 | 125 s |
| aurel | Aurel, Santo da Espada SSS | 9.000 | 66 | 210 | 340 / 540 | 14.000 | 145 s |
| ilyra | Ilyra, a Fiandeira | 9.600 | 66 | 230 | 350 / 560 | 0, abre o final | 155 s |

Duração alvo é de luta efetiva, com o jogador atacando cerca de 35% do tempo.

### 1. Cravo — ensina a ler

Barbarian em 1,45×, machado de duas mãos, chaves e correntes. Arena com 4 pilares quebráveis.

| Golpe | Aviso | Recup. | Resposta |
| --- | --- | --- | --- |
| Machadada (leve) | 700 | 900 | Aparar ou esquivar |
| Vai e volta (2 leves) | 650 / 550 | 1.000 | Esperar o segundo |
| Racha-chão (pesado) | 1.100 | 1.400 | Esquivar para o lado e punir |
| Corrente (6 m, indefensável) | 1.000 | 1.300 | Esquivar; num pilar, prende por 2,5 s |

**Fase 2, em 50%:** arranca a própria máscara, encadeia racha-chão depois do vai e volta e anda 20% mais rápido.

### 2. Sóror Catraca — ensina prioridade

Skeleton\_Mage em 1,35×, com três rodas de ossos orbitando.

| Golpe | Aviso | Recup. | Resposta |
| --- | --- | --- | --- |
| Conta (3 ossos teleguiados) | 800 | 1.000 | Correr de lado ou aparar |
| Roda rasteira (leve, linha) | 750 | 900 | Esquivar através |
| Cajado (2 leves) | 550 / 600 | 900 | Aparar |
| Total (pesado, círculo de 5 m) | 1.300 | 1.600 | Sair da área |
| Chamar os contados | 1.500 | 1.500 | Ergue 3 ossários com 50 de vida; no máximo 3 |

**Fase 2, em 60%:** perde uma roda a cada quebra de postura; cada roda perdida remove um projétil. **Fase 3, em 25%:** sem rodas, luta de perto e com pressa.

### 3. Bigorna — ensina posicionamento

Skeleton\_Warrior em 1,9×, coberto por placas procedurais de ferro e emissão laranja. Quatro calhas de lava na borda, que não ocupam o centro.

| Golpe | Aviso | Recup. | Resposta |
| --- | --- | --- | --- |
| Malhada (leve) | 750 | 850 | Aparar |
| Ritmo de forja (3 leves) | 700 / 700 / 1.000 | 1.300 | O terceiro atrasa |
| Onda de choque (pesado, anel) | 1.200 | 1.500 | Esquivar através do anel |
| Vazamento (indefensável, 3 poças) | 900 | 1.000 | Mudar de lugar |
| Braço quente (pesado, 5 m) | 1.300 | 1.700 | Punir as costas |

As costas recebem 25% a mais. A cada 90 s ele para em uma calha para reaquecer por 4 s: atacar ali causa o dobro de postura. **Fase 2, em 45%:** as placas caem, defesa vai a 20, os golpes ficam 15% mais rápidos.

### 4. Aurel — ensina domínio

Knight em 1,1×, espadão, aura branca e dourada. É o espelho do jogador: esquiva, apara e tem Energia.

| Golpe | Aviso | Recup. | Resposta |
| --- | --- | --- | --- |
| Quatro cortes (leves) | 500 / 420 / 420 / 700 | 900 | O último atrasa |
| Estocada (pesado, 6 m) | 800 | 1.000 | Aparar causa 60 de postura |
| Crescente (leve, projétil) | 700 | 800 | Esquivar através |
| Passo Relâmpago (leve) | 450 | 700 | Aparar no brilho |
| Mil Luas (pesado, 5 ondas) | 1.400 | 1.800 | Achar o vão e avançar |
| Guarda | – | – | Se levar 3 leves seguidos, apara; um pesado quebra |

**Fase 2, em 50%:** vozes dos Descartados tomam a trilha e uma segunda sombra repete o último golpe com 600 ms de atraso e metade do dano. Em 10% ele larga a guarda; o último golpe é dado por escolha do jogador, atacando ou interagindo. As duas opções contam como vitória e mudam só o painel seguinte.

### 5. Ilyra — a roleta como chefe

Figura velada (Mage branco, 1,3×) diante da Roda gigante, de 9 m. **A Roda sorteia o próximo ataque à vista de todos:** 6 setores, cada um com cor, símbolo e som. O giro dura 1,2 s e o ponteiro mostra o resultado antes do aviso.

| Setor | Ataque | Aviso | Resposta |
| --- | --- | --- | --- |
| Espada | 5 lâminas em sequência (leves) | 700, depois 350 cada | Aparar em ritmo |
| Lua | Ondas em cruz que giram (pesado) | 1.100 | Andar junto com o vão |
| Osso | Círculos no chão (pesado) | 1.200 | Sair da área |
| Brasa | Anel que se fecha (indefensável) | 1.000 | Esquivar para fora |
| Fio | Puxão e corte (leve, depois pesado) | 900 / 800 | Esquivar para o lado |
| Vazio | Nada. Ilyra fica exposta por 3 s | – | Atacar |

Acertar a Roda com um golpe pesado enquanto gira avança um setor: é possível **roubar no sorteio**, e é essa a graça da luta. O mesmo setor não sai três vezes seguidas; Vazio sai no máximo a cada 4 giros.

**Fase 2, em 60%:** dois ponteiros, dois ataques encadeados com 800 ms entre eles. **Fase 3, em 25%:** a Roda racha. Ela para de lutar bem e fala; os avisos ficam 20% mais longos. O fim é triste, não difícil.
