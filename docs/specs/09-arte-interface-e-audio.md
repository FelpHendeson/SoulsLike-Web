# 09. Arte, interface e áudio

## Direção de arte

**Manhwa em movimento:** volumes simples, cor chapada em 3 tons, contorno de tinta, luz de recorte forte e efeitos com cara de pincel. O brilho é reservado para poder: mana, aura, Fios e a Roda. O mundo é apagado; o poder é vivo.

| Elemento | Regra |
| --- | --- |
| Sombreamento | Toon em 3 faixas, com sombra puxada para azul-violeta, nunca preta |
| Contorno | Casco invertido, 0,02 a 0,035 m, cor `#17131F`. Só em personagens, armas e itens |
| Luz de recorte | Sempre no jogador e em chefes, para separar do fundo |
| Efeitos | Malhas de rastro e partículas aditivas; texturas geradas em canvas |
| Pós-processamento | Bloom leve e correção de cor no desktop. No celular, só correção de cor dentro do material |
| Aura | Casca emissiva que sobe em volta do corpo. Cresce a cada estágio de classe |

### Cores

| Uso | Cor |
| --- | --- |
| Tinta e fundo de interface | `#17131F` |
| Papel | `#F3EBDD` |
| Mana | `#58B7FF` |
| Aura | `#FFC24A` |
| Fios | `#F7E3A1` |
| Perigo indefensável | `#FF3B4E` |
| Veneno / Gelo / Queimadura / Corte | `#8BD450` / `#9FE8FF` / `#FF7A2F` / `#D66BFF` |
| Ranques C, B, A, S, SSS | `#9A98A3`, `#4C8DFF`, `#A45CFF`, `#FFC24A`, `#FFFFFF` |

## Modelos

Verificado em 24/12/2026: os três pacotes abaixo são CC0, estão no GitHub e foram baixados com sucesso.

| Pacote | Commit | Uso |
| --- | --- | --- |
| [KayKit Adventurers](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0) | `672074b` | Knight, Barbarian, Mage, Rogue, Rogue\_Hooded, armas e escudos |
| [KayKit Skeletons](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0) | `15b62b9` | Minion, Warrior, Mage, Rogue e armas de osso |
| [KayKit Dungeon Remastered](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0) | `b0ca9bd` | 203 peças de masmorra, na malha de 4 m |

**Medidas reais:** personagens com 4,6 a 7 mil triângulos, 41 ossos, cerca de 2,2 m; cada GLB pesa de 3,5 a 4,8 MB porque leva todas as animações. Aventureiros têm 76 animações; esqueletos têm as mesmas 76 e mais 19. Os dois usam o mesmo esqueleto, então as animações são compartilháveis.

### Quem usa o quê

| Personagem | Base | Mudanças |
| --- | --- | --- |
| Espadachim | Rogue sem capuz | Faixa, espada, aura dourada |
| Mago | Mage | Chapéu, cajado, runas azuis |
| Assassino | Rogue\_Hooded | Cinza-carvão, duas adagas |
| Guardião | Knight | Elmo, machado e escudo |
| Lâmina Arcana | Mage sem chapéu | Espada translúcida |
| Ceifador de Fios | Barbarian | Pálido, foice procedural |
| Aurel | Knight sem elmo | Branco e ouro |
| Ilyra | Mage | Véu procedural, flutua, 1,3× |

Classes da expansão (páginas 13 e 17), com os mesmos modelos:

| Personagem | Base | Mudanças |
| --- | --- | --- |
| Lanceiro | Knight sem elmo | Capa curta, lança procedural |
| Caçador | Rogue\_Hooded | Verde-musgo, besta |
| Evocador | Mage | Capuz baixo, grimório, Ecos translúcidos |
| Lutador | Barbarian | Faixas nos braços, manoplas procedurais |
| Devorador | Rogue | Sombra viva nos ombros |
| Apostador | Rogue | Colete vinho, dado flutuante |
| Sem-Classe | Modelo da classe anterior | Sem aura até o estágio II |
| Mestre Ivo | Barbarian | Cabelo branco, manto de neve |
| Lia | Rogue | Uniforme da Academia, balde |

Bruma, Valência e o Último Inverno estão na página 15; os clipes das armas novas, na 17.

O jogador escolhe entre 6 tons de pele, 8 cores de cabelo e 6 cores de tecido, por troca de cor no material. Não há escolha de gênero, só de aparência.

### Proporção: teste obrigatório no marco 1

Os modelos têm cabeça grande, no estilo infantil. Para chegar mais perto de manhwa, testar em tempo de execução: osso `head` em 0,72; `upperleg` e `lowerleg` 12% mais longos; `hips` elevado para manter os pés no chão. **Ainda não foi testado.** Aceitar se corrida, esquiva e golpe não mostrarem pés atravessando o piso nem arma fora da mão. Se falhar, usar só a cabeça em 0,8 e seguir.

### Animações

| Uso | Clipe |
| --- | --- |
| Parado, andar, correr | `Idle`, `Walking_A`, `Running_A`, `Running_B` |
| De lado e para trás com mira | `Running_Strafe_Left`, `Running_Strafe_Right`, `Walking_Backwards` |
| Esquiva (0,4 s, esticar para 0,62) | `Dodge_Forward`, `Dodge_Backward`, `Dodge_Left`, `Dodge_Right` |
| Espada | `1H_Melee_Attack_Slice_Diagonal`, `1H_Melee_Attack_Slice_Horizontal`, `1H_Melee_Attack_Chop`; pesado `1H_Melee_Attack_Stab` |
| Espadão e foice | `2H_Melee_Attack_Slice`, `2H_Melee_Attack_Chop`, `2H_Melee_Attack_Spin`; pesado `2H_Melee_Attack_Stab` |
| Adagas | `Dualwield_Melee_Attack_Slice`, `Dualwield_Melee_Attack_Chop`, `Dualwield_Melee_Attack_Stab` |
| Cajado | `Spellcast_Shoot`, `Spellcast_Raise`, `Spellcast_Long` |
| Guarda | `Blocking`, `Block_Hit`, `Block_Attack` |
| Dano, quebra, morte | `Hit_A`, `Hit_B`, `Lie_Down`, `Death_A`, `Death_B` |
| Cantil, interagir, descansar | `Use_Item`, `Interact`, `Sit_Floor_Down`, `Sit_Floor_Idle`, `Sit_Floor_StandUp` |
| Esqueletos | `Skeletons_Awaken_Floor`, `Spawn_Ground_Skeletons`, `Death_C_Skeletons`, `Death_C_Skeletons_Resurrect`, `Taunt` |

A velocidade do clipe é dividida em aviso, ativo e recuperação, para bater com os tempos das páginas 03 e 07. A regra manda no tempo; a animação acompanha.

### Feito em código

Foice, lança, Fagulha, a Roda, rodas de osso, placas da Bigorna, correntes, véus, elevador, Roca, efeitos e o céu. Nenhum depende de arquivo externo.

### Processamento

Um script de build separa as animações em um único `anims.glb`, retira-as dos personagens, junta as malhas de cada personagem que usam o mesmo material, comprime e grava em `public/assets`. Guardar as licenças e a tela de créditos.

## Interface

**Janela do Sistema:** painel escuro translúcido, borda fina clara, cantos cortados e linha de fio que se desenha ao abrir. Todo menu do jogo é essa Janela.

**Fontes:** Chakra Petch para títulos e números, Alegreya Sans para texto, ambas do Google Fonts, com licença OFL. Servir do próprio projeto, com acentos do português.

### Tela de jogo

| Lugar | Elemento |
| --- | --- |
| Alto, esquerda | Retrato da personagem com o nível, na cor da classe; ao lado, Vida (marca a cada 100), Fôlego e Energia, com rastro do dano recente. Efeitos ativos embaixo |
| Alto, direita | Fios e aviso de ganho; no toque, também a pausa |
| Embaixo, centro (PC e gamepad) | Cantil e item rápido, depois as 4 técnicas com custo, recarga em segundos e a tecla de cada uma |
| Barra do chefe | PC: acima das técnicas. Toque: no alto, ao centro. Traços marcam a troca de fase |
| Sobre o alvo | Ponto de mira, vida, postura e estados |
| Avisos | Dica no alto, ao centro; itens recebidos à direita no PC e abaixo das barras no toque |

**Toque:** o ataque fica no canto direito, grande, com o ícone da arma em uso. No anel de dentro, esquiva, guarda e mira. No de fora, Cantil e as 4 técnicas, na cor da classe. Um botão sem energia ou em recarga fica apagado, a mira travada fica vermelha e o Cantil pulsa com a vida abaixo de 35%. O botão de interagir aparece ao lado do leque. O retrato abre o menu da personagem. Arrastar com o dedo no ataque gira a câmera; com a mira travada, arrastar o lado direito troca de alvo. O leque encolhe em tela baixa, e Opções, Toque, "Mudar os botões de lugar" deixa arrastar cada um.

### Telas

Título; Prólogo; Sorteio; Jogo; Pausa; Personagem (atributos, equipamento, habilidades, Dons, títulos); Roca (descansar, subir de nível, evoluir, viajar); Forja; Loja; Roda; Lembranças; Opções; DEVOLVIDO; Final e resumo; Créditos.

**Painéis de manhwa:** cenas do próprio motor, renderizadas em quadros com trama de pontos, bordas de tinta e balões. Assim não dependem de imagem externa e mostram o personagem que o jogador montou. Ilustrações feitas por IA podem substituir painéis depois, no mesmo formato.

**Regras:** texto de no mínimo 16 px no celular; contraste de 4,5:1; foco sempre visível; toda ação destrutiva pede confirmação; nenhuma tela exige mouse.

## Áudio

- **Efeitos:** sintetizados com Web Audio, em camadas: ataque, corpo e cauda. Variação de tom de 6% a cada repetição.
- **Música:** composta em código, em camadas que entram conforme a tensão. Exploração, combate, chefe e refúgio.
- **Tema da Roda:** quatro notas, Lá, Dó, Mi, Ré. Aparece lento no refúgio, distorcido na Fundição, em coro na Catedral e completo no final.
- **Sons que informam:** aviso indefensável, janela de aparo, postura quase quebrada, Energia cheia e vida baixa. Cada um com legenda opcional.
- Volumes separados para geral, música, efeitos e interface. O áudio começa só depois do primeiro toque, como os navegadores exigem.

Bibliotecas CC0 de som (Kenney, OpenGameArt) podem melhorar os efeitos depois. O ambiente em que estas specs foram escritas não alcança esses sites, por isso a versão 1 não depende deles.

## Continuação

- [09A. Redesign visual 3D](09a-redesign-visual-3d.md)
- [09B. Roupas: do trapo à lenda](09b-roupas.md)
