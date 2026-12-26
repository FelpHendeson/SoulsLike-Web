# 03. Combate, câmera e controles

Esta página é a fonte dos números de combate. Tempos em milissegundos, distâncias em metros. 1 unidade do mundo = 1 metro; o personagem tem cerca de 2,2 m.

## Atributos

Todos começam em 10. Cada nível dá 1 ponto.

| Atributo | Efeito |
| --- | --- |
| Vigor | Vida = 300 + 22 por ponto até 20, e 12 por ponto acima de 20 |
| Fôlego | Fôlego máximo = 100 + 3 por ponto acima de 10 |
| Força | Dano de espadão e machado |
| Destreza | Dano de adagas |
| Arcano | Dano de cajado |
| Espírito | Energia máxima = 100 + 3 por ponto acima de 10 |

A espada usa o maior entre Força e Destreza. A foice usa o maior entre Destreza e Arcano. A classe Lâmina Arcana também pode usar Arcano com espada.

## Fórmulas

```txt
Ataque  = base_da_arma × (1 + 0,02 × escala × (atributo − 10)) × (1 + 0,08 × melhoria)
Dano    = Ataque × multiplicador_do_golpe × 100 / (100 + defesa_do_alvo) × bônus
Defesa do jogador = defesa_da_armadura + 1,5 × nível
```

Arredondar no fim, mínimo 1. Os bônus de mesma origem somam; os de origens diferentes multiplicam. Teto do total de bônus: 2,5×, sem contar o golpe crítico.

## Fôlego

| Ação | Custo |
| --- | --- |
| Esquiva | 22 |
| Correr | 12 por segundo |
| Golpe leve | 9 a 18, conforme a arma |
| Golpe pesado | 24 a 34, conforme a arma |
| Bloquear um golpe | 40% do dano que seria recebido, máximo 45 |
| Aparar com sucesso | 0 |

Recupera 45 por segundo, 500 ms depois do último gasto; bloqueando, 15 por segundo. Uma ação pode começar com qualquer Fôlego acima de zero e deixar o valor em zero. Zerar bloqueando quebra a guarda: 1.200 ms de vulnerabilidade.

## Energia: Mana e Aura

Uma barra só, com nome, cor e regra conforme a classe.

|  | Mana (azul) | Aura (dourada) |
| --- | --- | --- |
| Quem usa | Mago, Lâmina Arcana, Ceifador | Espadachim, Assassino, Guardião |
| Recupera sozinha | 3 por segundo | Não |
| Por golpe leve / pesado que acerta | 3 / 6 | 6 / 12 |
| Por aparo ou esquiva perfeita | 15 | 20 |
| Descansar na Roca | Enche | Vai a 50% |

## Armas: ritmo

Cada família tem 3 golpes leves em sequência e 1 pesado, que pode ser carregado. Os tempos são do golpe leve médio.

| Família | Base | Escala | Aviso | Ativo | Recuperação | Alcance | Fôlego leve / pesado | Multiplicador dos leves | Pesado / carregado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Espada | 62 | 1,00 | 220 | 120 | 380 | 2,4 | 13 / 26 | 1,0 · 1,0 · 1,2 | 1,8 / 2,6 |
| Espadão | 98 | 1,00 | 420 | 160 | 570 | 3,1 | 18 / 34 | 1,0 · 1,0 · 1,3 | 1,8 / 2,8 |
| Machado e escudo | 74 | 0,95 | 290 | 130 | 460 | 2,3 | 15 / 28 | 1,0 · 1,0 · 1,2 | 1,8 / 2,6 |
| Adagas | 38 | 1,10 | 120 | 90 | 220 | 1,8 | 9 / 24 | 1,0 · 1,0 · 1,0 (2 acertos) | 2,2 / 3,0 |
| Cajado | 46 | 1,20 | 240 | projétil | 380 | 14 | 10 / 26 | 1,0 · 1,0 · 1,3 | 2,0 / 3,0 |
| Foice | 84 | 1,05 | 360 | 180 | 460 | 3,0 | 16 / 30 | 1,0 · 1,0 · 1,3 | 1,8 / 2,7 |

Lança, besta, grimório e manoplas estão na página 17.

O terceiro golpe das adagas tem dois acertos de 0,6 cada. O projétil do cajado viaja a 18 m/s e corrige a mira em até 8 graus. A recuperação pode ser cancelada em esquiva depois da metade.

**Memória de comando:** 180 ms. Um botão apertado nesse intervalo antes do fim da ação executa assim que possível. Guardar só o último comando.

## Defesa

| Ação | Regra |
| --- | --- |
| Esquiva | 620 ms no total, 4,2 m de deslocamento, invulnerável de 40 a 320 ms. Sem direção, recua 2,8 m |
| Esquiva perfeita | Evitar um golpe com a invulnerabilidade iniciada há no máximo 140 ms. Dá Energia e deixa o mundo a 35% da velocidade por 250 ms. O jogador fica em velocidade normal |
| Bloqueio | Segurar. Reduz o dano em 60% com arma, 100% com escudo. Só golpes vindos de um arco frontal de 140 graus |
| Aparo | Os primeiros 160 ms do bloqueio. Anula o dano, causa 40 de postura. Intervalo mínimo de 350 ms entre tentativas |
| Golpe indefensável | Aviso vermelho e som próprio. Só esquiva resolve |

## Postura e crítico

- Cada inimigo tem postura. Golpe leve causa 10, pesado 25, carregado 40, aparo 40. Multiplicar por 0,6 com adagas e por 1,5 com espadão.
- A postura recupera 8 por segundo depois de 3 s sem dano.
- Ao quebrar: o inimigo fica exposto por 2.500 ms e o ataque próximo vira **golpe crítico**, de 3,0× o ataque, com invulnerabilidade durante a animação.
- Golpe pelas costas em inimigo que ainda não viu o jogador: também 3,0×.

## Estados

| Estado | Efeito | Acúmulo |
| --- | --- | --- |
| Queimadura | 2% da vida por segundo durante 5 s (chefes: 0,4%) | 100 pontos |
| Gelo | 30% mais lento por 6 s; o próximo pesado causa 25% a mais | 100 pontos |
| Veneno | 1% da vida por segundo durante 12 s (chefes: 0,2%) | 100 pontos |
| Corte de Fio | O próximo golpe causa 8% da vida máxima (chefes: 2,5%) | 100 pontos |

Cada acúmulo perde 10 pontos por segundo. Em chefes, cada ativação aumenta o limite daquele estado em 50.

## Morte

1. Tela **DEVOLVIDO**, no máximo 2,5 s, com opção de pular.
2. Todos os Fios não gastos ficam numa Meada no último ponto seguro pisado, nunca dentro de abismo, lava ou arena fechada de chefe. Na arena, ela fica diante da porta.
3. O jogador volta à última Roca. Os inimigos comuns voltam. Elites, chefes, atalhos e itens não voltam.
4. Morrer de novo sem recolher apaga a Meada anterior.

## Câmera

- Terceira pessoa, distância de 5,2 m, altura de 1,9 m, campo de visão vertical de 60 graus.
- Colisão por varredura de esfera de raio 0,25 m. A aproximação é imediata, e o retorno leva 300 ms.
- **Mira travada:** alcance de 18 m, escolhe pelo menor ângulo em relação ao centro da câmera. Solta acima de 22 m ou depois de 2 s sem visão. Com chefe, a câmera sobe 0,6 m e afasta 1,2 m.
- Tremor de câmera de 0 a 100% nas opções. Nunca girar a câmera sozinha com o jogador mexendo nela.

## Impacto

Parada de 50 ms no golpe leve, 90 no pesado, 120 no aparo e 160 no crítico. A pausa atinge só atacante e alvo. Junto: faísca na direção do corte, clarão branco de 60 ms no alvo, som em camadas e vibração.

## Controles

Todos remapeáveis no teclado e no gamepad. O jogo detecta o último dispositivo usado e troca os ícones na hora.

| Ação | Teclado e mouse | Gamepad (padrão Xbox / PlayStation) | Toque |
| --- | --- | --- | --- |
| Mover | WASD | Analógico esquerdo | Analógico flutuante na metade esquerda |
| Câmera | Mouse | Analógico direito | Arrastar na metade direita |
| Golpe leve | Botão esquerdo | RB / R1 | Botão Ataque, toque |
| Golpe pesado | Shift + botão esquerdo | RT / R2 | Botão Ataque, segurar 250 ms |
| Bloquear e aparar | Botão direito | LB / L1 | Botão Guarda |
| Esquivar | Espaço, toque | B / Círculo, toque | Botão Esquiva |
| Correr | Espaço, segurar | B / Círculo, segurar | Analógico empurrado até a borda |
| Travar mira | Q ou botão do meio | R3 | Botão Mira; tocar no inimigo também trava |
| Trocar alvo | Roda do mouse | Analógico direito para o lado | Deslizar com a mira travada |
| Habilidades 1 a 4 | 1, 2, 3, 4 | LT / L2 segurado + A, B, X, Y | 4 botões em arco |
| Cantil | R | X / Quadrado | Botão Cantil |
| Interagir | E | A / Cruz | Botão contextual |
| Trocar item rápido | F | Direcional esquerda e direita | Tocar no ícone do item |
| Usar item rápido | G | Direcional para cima | Segurar o ícone do item |
| Trocar postura (página 14) | Z | Direcional para baixo | Tocar no retrato |
| Cantiga (página 14) | V | L3 + R3 | Segurar o retrato |
| Quinta habilidade, só Sem-Classe | 5 | LT + RT | Quinto botão do arco |
| Menu do personagem | Tab | View / Share | Botão no topo |
| Pausa | Esc | Menu / Options | Botão no topo |

**Gamepad:** API Gamepad com mapeamento `standard`; zona morta radial de 0,15; conexão a quente; vibração quando existir. Desconectar pausa o jogo. Todos os menus funcionam só com direcional, A e B.

**Toque:** botões de no mínimo 48 px CSS, com 8 px de folga, respeitando as áreas seguras. Tamanho, opacidade e posição ajustáveis. Vários toques ao mesmo tempo. Jogo na horizontal; na vertical, aviso para girar o aparelho.

**Ajuda de mira no toque:** ligada por padrão. Sem alvo travado, golpes giram o personagem até 35 graus para o inimigo mais próximo dentro do alcance.

## Dificuldade e acessibilidade

- **Jornada:** dano recebido 0,7×, janela de aparo de 220 ms e invulnerabilidade até 400 ms.
- **Descartado:** padrão, os números desta página.
- A troca é livre em qualquer Roca, sem punição.
- Opções: tamanho de texto, reduzir movimento, reduzir clarões, avisos de golpe com forma além da cor, legendas de sons importantes, alternar em vez de segurar, e sensibilidade por dispositivo.
