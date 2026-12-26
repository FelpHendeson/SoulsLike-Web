# 09A. Redesign visual 3D — personagens, monstros e produção

> 🎯 Direção de arte v2, proposta para a próxima iteração visual. A meta é que Roda das Almas pareça um jogo 3D autoral de aventura sombria, não um kit de assets com cores trocadas. Esta página complementa a 09 e especifica a evolução do visual; não altera a história, regras, colisões, balanceamento ou escopo jogável. A implementação ainda depende de validação visual no jogo.

## 1. Referencial e ambição

### Prancha de referência — Espadachim e Cravo

*(A prancha é uma imagem que está só na página do Notion.)*

Conceito original gerado para definir o alvo de A1: volumes adultos, roupa e armadura com formas distintas, identidade visual de costas e frente, máscara removível. O nível de detalhes deve ser adaptado ao orçamento móvel, assando costuras, arranhões e desgaste em textura. Não é um modelo GLB, uma captura real do jogo ou uma exigência de realismo fotográfico; a integração deve provar a qualidade em movimento. A figura do herói é uma variante visual, não a única aparência permitida.

Felipe citou os projetos 3D do canal [Caverna da IA](https://www.youtube.com/@CavernaIA_OFC), especialmente o RPG medieval contra um dragão no comparativo dos sete níveis de esforço e o [Red Dead em 5 e 10 horas](https://youtu.be/xL8vfKOJm6A). Os títulos e descrições foram localizados; a reprodução integral dos vídeos não estava acessível nesta consulta. Usá-los como referência de ambição e de iteração dentro de uma experiência jogável, não como comprovação de determinada técnica, qualidade em dispositivo móvel ou de que os modelos foram produzidos de uma forma específica. [Comparativo do dragão](https://www.youtube.com/watch?v=2JUB8jrt5m4).

A lição para este projeto é investir tempo na direção visual e nas sucessivas revisões da mesma cena. Não recriar Red Dead nem copiar designs de outras obras. O objetivo é uma identidade própria para Orvane. Não confundir uma imagem conceitual bonita com um modelo 3D animado ou uma demonstração com uma campanha pronta.

**Diagnóstico técnico (base 0.3.1, commit 9115f81):** o jogo já tem Three.js/WebGL2, personagens KayKit CC0, animações compartilhadas, atlas, toon shader em três faixas, contorno e iluminação de recorte. O código de personagem reduz a cabeça para 64%, alonga pernas/eleva quadril e estreita a capa. Isso resolve parte das proporções, mas não muda o design anatômico, volumes simplificados, rosto, costuras, equipamentos e silhuetas de origem. Lâmina Arcana/Mago e Espadachim/Rogue, por exemplo, compartilham bases; ocultar chapéu ou repintar é útil no protótipo, insuficiente para o padrão final. O render não foi visualmente validado nesta consulta; estas são observações de código, não julgamento de screenshots.

Fontes do projeto: [09. Arte, interface e áudio](09-arte-interface-e-audio.md); [02. História, mundo e roteiro](02-historia-mundo-e-roteiro.md); [04. Classes, técnicas e evoluções](04-classes-tecnicas-e-evolucoes.md); [07. Inimigos e chefes](07-inimigos-e-chefes.md); [10. Arquitetura técnica](10-arquitetura-tecnica.md); [11. Plano de execução, testes e aceite](11-plano-de-execucao-testes-e-aceite.md); [implementação publicada usada na análise](https://github.com/FelpHendeson/SoulsLike-Web/tree/9115f81591cded7de237917363aa65d82d81b8a4).

## 2. Norte estético — Manhwa sombrio em 3D, adulto e esculpido

### Referências de Felipe — refinamento de 24/12/2026

**Variante A — acabamento de manhwa estilizado (recomendação prioritária para comparar no A1):**

*(Imagem só na página do Notion.)*

Mesma modelagem conceitual da prancha anterior, com sombras em planos de cor azul-violeta, traços faciais e cabelos mais gráficos, metais com arestas pintadas e contraste claro, sem a textura tão realista. Este é o alvo visual recomendado após as referências de Felipe; precisa da validação dele em movimento no jogo. Ainda é arte de referência, não modelo 3D funcional.

Felipe gostou da prancha do Espadachim e do Cravo, mas especificou que o estilo desejado deve se aproximar da combinação de Shadow Slave, Solo Leveling, Pick Me Up!, Espadachim do Norte, Dark Souls e World of Warcraft. A prancha anterior continua como referência de volumes, construção e identidade; não é a escolha de acabamento fotorrealista. A direção preferida é **fantasia sombria de manhwa em 3D, com pintura estilizada e forte leitura de RPG**. Todas as criações devem ser originais de Orvane; não copiar personagens, armaduras, monstros, armas, logotipos ou cenas de nenhuma dessas obras.

| Inspiração | O que queremos aproveitar (interpretação visual) |
| --- | --- |
| Shadow Slave | Misterioso, grandioso e opressivo; reino de ruínas, criaturas anômalas e sombras profundas. Contraste entre um protagonista vulnerável e poderes que parecem sobrenaturais. Referência de atmosfera, pois a obra escrita não impõe um único estilo de ilustração. |
| Solo Leveling | Protagonistas adultos de traço marcante, rosto/hair sculpt expressivos, silhuetas elegantes, contrastes azul-violeta e efeitos de poder densos e controlados, progressão visual espetacular. |
| Pick Me Up! | Sensação de equipe e classes de RPG; guerreiros, mísseis mágicos e inimigos de fantasy com papéis reconhecíveis pelo vestuário e arma, evolução que muda aparência e não só a cor. |
| Espadachim do Norte | Design de espadachim austero, formas angulares, tecido amplo com movimento, postura disciplinada e contraste gráfico; ataques com traços fortes, silhuetas silenciosas e austeras. |
| Dark Souls | Ruínas monumentais, metal castigado, armaduras com função, chefes sinistros ligados à história, ambientação que conta a tragédia sem palavras; iluminação dramática sem esconder a leitura dos golpes. |
| World of Warcraft | Leitura de personagens à distância, armas e acessórios expressivos, porções de volume bem diferenciadas, superfícies pintadas à mão e contraste por facção/classe. Não usar chibi, proporções caricatas extremas nem excesso de cores saturadas. |

**Aplicação no jogo:** proporções adultas e estilo anime/manhwa mais evidente no rosto (maxilar, nariz, olhos de tamanho moderado, cabelo esculpido em mechas marcantes), malha tridimensional com contornos seletivos, texturas hand-painted e sombras com tonalidade fria, poucas zonas de ouro envelhecido e vinho profundo. O nível de detalhe da primeira prancha é um alvo de design, não um requisito de poros, poeira ou PBR ultra-realista. Roupas, armas e armaduras são desenhadas como volumes distintos. Os efeitos das habilidades devem lembrar traços de manhwa e ser legíveis na câmera móvel, com assinatura distinta para cada classe.

A fusão é: atmosfera de Shadow Slave + personagens de manhwa adulto + cenário de dark fantasy em ruína + clareza de silhueta de um RPG estilizado. O resultado deve parecer um jogo que pertence a Orvane, não a uma colagem de franquias. No A1 compare dois acabamentos do MESMO modelo com a mesma câmera e iluminação: (A) mais gráfico/hand-painted com sombras em faixas e (B) semi-realista estilizado com transições suaves. Escolher o que melhor combina identidade autoral, animação, legibilidade e desempenho. Felipe gostou da ficha de formas; evitar recomeçar por outro design sem justificativa.

Pense em um personagem de manhwa que ganhou volume e pode ser visto de qualquer ângulo: anatomia adulta estilizada, formas desenhadas com intenção, roupa com peso, cabelo em mechas esculpidas, armaduras em placas chanfradas, rosto expressivo sem realismo fotográfico. A sombra tem cor. O metal parece metal, o tecido parece tecido e o osso parece osso. Não são bonecos de peças cúbicas, nem chibi, nem humano fotorrealista genérico.

- Proporção proposta para o humano: 6,5–7,5 cabeças, ombros naturais, mãos com forma de pegada, pernas/braços proporcionais, queixo e nariz definidos, olhos adultos legíveis. Medir na malha em repouso; preservar cápsula e escala da simulação. Chefe tem proporções próprias.
- Linguagem de formas: triângulos e diagonais em agilidade/ameaça; retângulos largos em proteção e força; arcos e círculos vazados em magia, Conclave, Fios e Roca. A silhueta deve identificar o papel sem depender da cor.
- Hierarquia: duas ou três massas grandes, algumas formas médias e poucos detalhes pequenos. Vista de costas, em câmera de combate, tem prioridade sobre ornamentos na frente.
- Cabelo por volumes e mechas, não um capacete liso. Rosto com planos de testa, maçãs, mandíbula, nariz, pálpebras e sobrancelhas; olho sem brilho artificial. Mãos e dedos simplificados, mas convincentes na arma. Não exigir rosto ultra detalhado distante.
- Materiais: couro áspero em cintos/luvas, tecido pesado com dobras grandes esculpidas, ferro com recortes/reflexo controlado, osso fosco, metal divino dourado com desgaste. Pintura de textura e oclusão assada para profundidade, sem depender de PBR caro ou texturas fotográficas. Testar toon polido com transições sutis e traço fino/limitado, contra a versão atual.
- Distribuição visual sugerida: 70% tons apagados, 25% separação/material e 5% acentos de magia. Preservar os códigos de perigo, Mana, Aura, Fios e raridade da 09. Minimizem superfícies inteiramente emissivas.
- Motivo de Orvane: fuso, fio rompido, espiral e selos de registro. Descartados têm remendos e ferragens reaproveitadas; Conclave tem anéis perfeitos, costura cerimonial e acabamento hierárquico. A diferença conta história sem precisar de fala.
- Toda forma deve influenciar a leitura: não adicionar espinhos por toda parte, runas aleatórias, capas gigantes, ornamentos indistinguíveis, proporções de brinquedo, brilho excessivo, olhos gigantes, texturas borradas, ou colocar todos os personagens na mesma armadura tingida.

Paleta de apoio (proposta, não substitui os sinais funcionais da 09):

| Uso | Tons |
| --- | --- |
| Sombra, tinta, carvão | #17131F, #292936, #39404A |
| Pedra e ferro do Poço | #52636A, #303B42, #776A59 |
| Trapos/desgaste | #7C7465, #3E3431, #B6A58C |
| Bronze e ouro envelhecido | #78552F, #B29557, #DFC37C |
| Patamar, tecido e luz de abrigo | #46354E, #735F76, #C29C73 |
| Energia | Mana #58B7FF; Aura #FFC24A; Fios #F7E3A1; perigo #FF3B4E |

## 3. Bíblia de design dos personagens — primeira fatia

As roupas por estágio, caminho e armadura estão na [página 09B](09b-roupas.md). O personagem começa com roupa simples; os trajes completos das classes abaixo valem como estágio II.

Todos os humanos abaixo devem parecer habitantes do mesmo mundo, mas ter modelagem e acessórios próprios. As roupas de estágio I não podem parecer armaduras lendárias de estágio IV. O herói continua personalizável; a identidade do rosto, os índices de pele/cabelo/tecido e o nome sobrevivem à troca de classe. Não fixar gênero para a narrativa.

| Modelo | Silhueta, volumes e construção | Materiais/acentos e identificação |
| --- | --- | --- |
| Descartado inicial (sem classe) | Corpo adulto esguio, camisa de linho rasgada na manga, casaco curto aberto por cima, cinto de pano amarrado, calça funcional, botas gastas. Queixo natural e cabelo em mechas. Pequeno selo de registro riscado no peito, grilhão aberto no pulso. | Grafite, linho cru, marrom, latão velho. Uma tira de tecido nas costas com fio solto, visível na câmera. Sem aura antes de escolher classe. |
| Espadachim | Figura ágil de casaco curto assimétrico, ombreira fina só no lado da espada, duas camadas de tecido na cintura, faixa e bainha bem fixa. Punhos e botas de couro, espada de recruta com guarda simples e pomo de fuso. Postura ereta, centro de gravidade adiante. | Azul escuro/cinza, couro, aço frio e bordado dourado sutil. A faixa e a lateral única permanecem identificáveis sem a espada. |
| Mago | Silhueta alongada e vertical: capuz ou chapéu de aba irregular adulta, manto estreito em painéis até as canelas, gola alta, ombros leves, cinto com pequenos receptáculos rúnicos. Cajado de Freixo com ponta vazada e núcleo azul; sem cajado gigantesco. | Tecido índigo, cinza-gelo, fechos de bronze. Mana azul aparece no núcleo e nas runas funcionais, não no corpo inteiro. Manto não esconde os pés. |
| Assassino | Corpo leve com capuz angular justo e máscara parcial opcional, lenço fino, peitoral de couro segmentado e proteção de antebraço, calça ajustada com tiras, duas adagas em bainhas laterais. Silhueta baixa e diagonal; tecido traseiro curto. | Carvão e cinza frio, bordas azuladas e mínimo bronze. Pescoço/rosto distinguíveis contra fundo escuro. Nada de transformar roupa em armadura pesada. |
| Guardião | Ombros amplos, placas de aço rebitadas sobre gambesão, cotovelos e joelhos articulados, escudo redondo remendado com marca de fuso quebrada e machado de lenha. Elmo com abertura que mantém a leitura da cabeça. Base humana robusta, não cabeça pequena sobre um cubo. | Ferro frio, couro escuro, pátina cobre e pequenos detalhes âmbar. Escudo e largura são a assinatura; manter o movimento do braço e a pose de bloqueio legíveis. |
| Lâmina Arcana | Duelista com casaco longo bipartido, gola alta, peitoral leve de placas sobre tecido, braçadeira rúnica única e joias de foco modestas. Não é o Mago sem chapéu: silhueta estreita e marcial, espada de vidro translúcida com espinha metálica. | Azul noturno, turquesa pálida e metal prata. Geometria de runas em torno do antebraço/cinto, brilho só durante feitiço; vidro legível contra parede clara. |
| Ceifador de Fios | Figura alta e magra, manto dividido curto na frente e pontas atrás, colar com fusos gastos, costuras largas no peito e luvas sem dedos simplificadas. Foice de Tecelão com arco grande, cabo longo, encaixe e gancho/fuso na extremidade. Sem copiar uma personificação genérica da morte. | Cinza pálido, preto-violeta, aço fosco e fios roxo-rosados de Corte conforme 09. Dívida acende um pequeno nó no tórax/pulso e se dissipa; não mudar hitbox da foice pelo desenho. |

### NPCs do Patamar e personagens de história

| Personagem | Direção |
| --- | --- |
| Bento | Ferreiro adulto, tronco largo, avental abrasado sobre camisa enrolada, braços fortes, prótese ou cicatriz não obrigatória; ferramentas de forja no cinto, fuligem nas mãos. Cabeça e barba/cabelo de volume adulto; martelo funcional. A roupa evidencia trabalho, não classe heroica. |
| Nona Zita | Pessoa idosa curvada discretamente, rosto marcado, cabelos grisalhos presos, xale com costuras e chaveiro de fusos, saia/casaco sobreposto para dar leitura à silhueta. Mãos de quem fiou por décadas. A Roda quebrada é o seu ponto focal, não efeitos chamativos. |
| Tomé | Mercador de colete vinho desbotado, bolsa transversal volumosa, moedas/caixinhas, expressão acolhedora astuta. Silhueta mais arredondada e aberta, braços soltos. |
| Aurel (preparação futura, sem criar a luta agora) | Contraste visual com o jogador: jovem adulto, silhueta nobre, armadura branca e dourada com selo circular perfeito, espadão cerimonial. Sem copiar roupa do herói. Fase futura: ouro rachado e segunda sombra conforme página 07. |
| Ilyra (preparação futura) | Figura velada, corpo alongado, tecido claro envelhecido, fios que se conectam ao ambiente em vez de adereços soltos, linguagem circular de roldana. Não antecipar revelações ao jogador. |

### Inimigos: devem parecer ameaças distintas, não o mesmo esqueleto repintado

| Inimigo | Design e leitura de ataque |
| --- | --- |
| Colono do Poço | Esqueleto humano adulto deformado por anos de descarte: caixa torácica reconhecível, clavículas e dedos compridos, maxilar assimétrico, restos de camisa e grilhão. Postura arqueada, peso projetado para frente, mãos vazias visíveis quando prepara o agarrão. Ossos marfim sujo, sombras azuladas, olhos apagados com mínimo recorte. |
| Besteiro de Vigia | Esqueleto estreito, capuz curto e peitoral de tiras, um ombro protegido, aljava/estojo de virotes lateral. A besta tem arco, coronha, corda e massa reconhecível mesmo longe. Preparação da mira destaca arma e ombro; virote e direção continuam visíveis. |
| Guarda Esquecido | Figura humanoide pesada, armadura escura incompleta, elmo com fenda estreita, gola de ferro e escudo cheio de marcas do Conclave riscadas. Uma placa solta revela tecido/osso. Silhueta quadrada com escudo frontal; ataque de escudo e contra-golpe distinguíveis a distância. |
| Cravo, o Carcereiro que Não Subiu | Primeiro grande marco de qualidade. Corpo 1,45× conforme a spec, centro de massa largo, costas curvas, braços musculosos cobertos de placas e correias. Máscara de ferro de carcereiro alongada, assimétrica e removível, fenda vertical; pescoço com coleira, chaves grandes no quadril, correntes grossas enroladas num antebraço, sobretudo rasgado em painéis traseiros. Machado de duas mãos com lâmina pesada, não foice, e cabo marcado de desgaste. A paleta é ferro preto, couro ferrugem, cinza e acentos âmbar. A fase 2 aos 50% arranca a máscara e revela um rosto humano marcado e cansado, pois ele também foi descartado. Mais assustador pela história e pelo movimento que pela quantidade de espinhos. Preservar os quatro pilares, a leitura da corrente, a machadada, a sequência e o Racha-chão. |

**Padrão para fases futuras:** cada chefe novo tem uma característica de silhueta impossível de confundir e uma transformação visual que corresponde à regra original. Sóror Catraca: três círculos de osso orbitantes, clériga angulada e fendas de contagem; Bigorna: massa metálica, juntas expostas, calhas e placas caindo; Aurel: simetria nobre; Ilyra: figura velada e Roda monumental. Não implementar zonas futuras nesta etapa.

## 4. Como obter 3D de verdade, não só uma imagem bonita

Estratégia proposta: não trocar de motor nem abandonar as animações que já funcionam. Construir um pipeline de modelos autorais, começando com dois ativos-piloto: Descartado/Espadachim (mesma base humana) e Cravo. Fazer um pequeno laboratório de arte jogável com um Guarda e o piso/paredes do Poço, usando a câmera real. Depois replicar o padrão.

### Rotas a avaliar no laboratório

1. **Edição do próprio kit (custo baixo, risco baixo):** aproveitar esqueleto/skin CC0 e substituir roupa, cabeça, cabelo, mãos, armadura, armas e acessórios com malhas novas, ajustando o bind pose. Não ficar preso a escalar ossos em runtime; o redesign tem de aparecer na geometria. Bom para manter clipes e compatibilidade.
2. **Modelo autoral procedural ou por modelagem (rota preferida para a identidade):** se Blender estiver realmente disponível, gerar/editar meshes com Python/Blender em etapas, inspecionar silhueta, fazer retopologia simplificada e transferir pesos para o rig compartilhado. Se não estiver, criar geometria em Three.js/glTF por vértices, extrusão, curvas, loft de perfis, superfícies suavizadas e malhas skinned, não apenas empilhar esferas e cubos. Exportar GLB reproduzível. Usar bevel seletivo, anéis e curvas para placas, bainhas, botas, capuz, máscara, correntes; vestir o corpo em volumes sobrepostos que acompanham os ossos. A escolha é por evidência visual, não pela ferramenta.
3. **Arte conceitual por IA + modelo 3D por ferramenta autorizada, opcional:** imagem é guia do escultor; não é skin/modelo pronto. Só considerar geração imagem→3D se houver ferramenta disponível, permissão/licença comercial para os arquivos e resultado com topologia aceitável. Não comprar créditos nem depender de serviço pago sem Felipe autorizar. Retopologia, correção de partes escondidas, UV, bake, rig, pesos e clipes são obrigatórios. Nada de texturas projetadas de uma única vista, recortes planos ou modelos sem rig substituindo secretamente os animados.

### Contrato técnico real do repositório

- Pontos de integração: `src/render/assets.ts` (GLTFLoader/Meshopt, Model, templates, makeRig, pintura); `src/render/character.ts` (BODY, HANDS, proporção, AnimationMixer, IMPACT, makeHero); `src/render/gameview.ts` (NPCs, inimigos, máscara de Cravo, câmera, qualidade); `src/render/materials.ts` (toon, contorno e efeitos); `src/render/portrait.ts` (prévia); `src/render/levelview.ts` (salas/lighting); `scripts/build-assets.mjs` (pipeline).
- Preservar hierarquia, nomes dos ossos, bind pose/inverse matrices e encaixes `handslotl`/`handslotr`. Um GLB novo não herda automaticamente animações. Inspecionar `anims.glb`, fazer um mapa de ossos e retarget/bake se necessário. Validar até não haver drift/pé atravessando piso ou arma solta em corrida, esquiva, aparo, bloqueio e golpes. Não aplicar o `proportion()` de novo em modelo já adulto.
- Hoje a personalização depende das células do atlas 8×8 em `paint()`, partes ocultadas por nome, `aGlow`, e atributos de skin normais/UV. Não usar um novo atlas e esperar que a pele/cabelo/tecido se pintem corretamente. Criar máscaras de material/vertex-color explícitas ou adaptar o pipeline mantendo os índices do save. Validar shader e contorno (sem rachaduras, contorno não flutua, normais corretas) para o novo modelo. A mesclagem atual pressupõe atlas compartilhado; preservar ou adaptar conscientemente.
- Manter animações compartilhadas onde possível. A regra da fase ativa do golpe manda no tempo; se trocar clipe/retarget, recalcular curva/fração visual de impacto e alinhar com simulação. Hitbox, alcance, escala, inventário, IDs, save e as regras de combate não devem ser alterados por uma melhoria de arte.
- Entregar GLB reais e script/fonte reproduzível, manifesto com origem/licenças, contagem de triângulos, texturas e clipes. Separar modelos, atlas, animações e armas conforme a infraestrutura atual. Não colocar assets pesados apenas para a página de título. Assets-fonte e versões antigas preservados para rollback. Nunca usar modelos extraídos de jogos protegidos.

### Qualidade e orçamento

As metas da página 10 continuam valendo. Perfil inicial proposto para experimentar: herói 8–16 mil triângulos, comuns 4–8 mil, Cravo 12–22 mil, armas 0,5–2 mil; nível baixo preferir LODs mais simples, redução de acessórios, atlas 512–1024; detalhes pequenos assados em textura, não milhares de polígonos. Os números são limites de partida, não justificativa para ultrapassar o orçamento de cena. Medir a versão atual primeiro.

- Cena móvel: 30 FPS mínimo estável, 60 desejável, até 150 draw calls e 250 mil triângulos visíveis; desktop 60 FPS conforme 10. Medir os passes de contorno, sombra, UI e efeitos, não só a malha. Primeiro download até 12 MB; total até 40 MB; publicar métricas comparáveis.
- Manter chunks e culling por sala, instâncias para adereços repetidos, compartilhamento de geometria/materiais, pools de partículas e projéteis, LOD/níveis de qualidade. Evitar luz para cada objeto, neblina volumétrica cara em todo o mapa e múltiplos contextos WebGL. Se a qualidade visual depende desses recursos, fazer alternativa leve. Perfil em desktop e Android WebGL2/APK quando disponível. Não afirmar FPS em celular sem medir num aparelho real.

## 5. Cenários, VFX e UI que valorizam os modelos

- Poço dos Descartados: alvenaria com blocos irregulares e quinas quebradas, áreas de ferrugem e umidade, passagens com arcos/grades legíveis, nichos de vigia, restos de registros e tecidos. A luz do alçapão do início deve criar um centro dramático. Todo cômodo tem função: descarte, corredor, vigia, descanso, travessia, segredo. Planejar composição com peças de fundo não colidíveis sinalizadas; não obstruir a planta, rota, itens e os quatro pilares.
- Arena de Cravo: colunas quebráveis, correntes do teto, chão marcado pela passagem do machado, grandes massas verticais, luz quente lateral e recorte frio no chefe. Preservar espaço de esquiva e leitura das áreas de perigo. Mostrar a escala pelo jogador diante do chefe.
- Patamar: abrigo humano, bronze gasto, cobertura de tecido e fogo localizado; Roda quebrada luxuosa na silhueta, descentrada com raios e fio tensionado; não revelar história futura. O caminho principal permanece visível.
- Shaders: material de pedra sem repetir o mesmo padrão a cada 4 m (variantes determinísticas, manchas, fissuras/decal atlas); bordas suaves com bake de AO, luz quente/fria contrastante; separação personagem/fundo em todas as salas. Bloom comedido, efeitos de ataque legíveis, trail da arma com forma de pincel e partículas de Fios na morte/loot; a área ativa sempre corresponde ao dano real.
- UI: preservar Janela do Sistema; tornar molduras, cartas de classe, ícones e raridade coerentes com a roda e linhas de fio. O jogo tem que parecer jogo e não painel de administração. Provar em 844×390 com escala de fontes e touch; não mascarar personagem usando HUD ou arte.

## 6. Prompt operacional (Claude)

```txt
Atue como diretor de arte, character artist 3D e technical artist do Roda das Almas. Leia 09A, 09, 02, 03, 04, 07, 10 e 11 no Notion e examine a branch real. A ambição é elevar o jogo de verdade, não apenas decorar o protótipo KayKit. Preserve a estética manhwa sombria, mas redesenhe efetivamente geometria, anatomia adulta, rosto, roupas, armaduras, armas e silhuetas. Use o padrão visual e as fichas de personagem desta página.

Comece no escopo existente, não crie campanha nova. Inventarie rig/GLBs/clipes/atlas e registre capturas e métricas atuais. Faça dois estudos distintos da mesma base Descartado/Espadachim (estilizado esculpido e manhwa de proporção mais adulta) e um Cravo fiel à ficha. Pode começar com mudanças grandes no mesh, não pare em mudar proporções/paleta. Faça uma cena-laboratório com câmera real, idle, corrida, giro, esquiva, aparo, golpes de espada, machado, fase 2 de Cravo e um Guarda; compare frente/costas/3-4 e personagem no tamanho de jogo. Imagens conceituais servem de alvo, entregáveis são malhas 3D animadas. Use pipeline local/CC0 sem custo; só use serviço pago com autorização.

Escolha a rota de modelagem pelo resultado visual e desempenho. Se a primeira tentativa ainda parecer brinquedo ou um conjunto de primitivas, revise as formas, anatomia, materiais e silhouette antes de propagar. Faça pelo menos uma segunda passagem de revisão comparando as capturas. Se o resultado não atingir a referência, exponha a diferença concreta e aja para corrigi-la. Não marque como pronto antes de render real.

Integre em PR pequeno com fallback antigo; mantenha simulação, saves, dimensões, nomes dos IDs e controles. Entregue primeiro a base adulta e Cravo com comparação e GIF/capturas de movimento reais (sem áudio novo). Solicite aprovação visual de Felipe da direção antes de fabricar todos os outros; não bloqueie testes e ajustes reversíveis esperando essa aprovação. Depois do aceite, aplique a mesma linguagem às seis classes, inimigos do Poço, NPCs e ambientes, uma etapa por vez, sem alterar regras.

Em cada entrega apresente imagens reais do jogo antes/depois em desktop e 844×390, modelos GLB, fontes/scripts, licenças, testes de regressão (incluindo animação/hitbox e saves), draw calls/triângulos/frame time/B de download; em aparelho real confirme controles e FPS se disponível, senão declare pendência. Não declare sucesso se apenas npm build passou ou se a cena não pôde ser renderizada.
```

## 7. Prompts de pranchas (quando Felipe solicitar renderização conceitual)

Base que precede cada pedido: "Prancha de model sheet para RPG 3D de manhwa dark fantasy autoral, figuras esculpidas estilizadas adultas, design legível em terceira pessoa, acabamento game-ready, anatomia natural, planos e formas grandes, roupa em camadas com peso, couro/ferro/tecido distinguíveis, iluminação neutra de estúdio, fundo cinza liso. Três vistas ortográficas (frente, perfil, costas), mesma escala, corpo inteiro, T ou A-pose relaxada, sem perspectiva dramática, sem efeitos luminosos que escondam geometria, sem texto, sem marcas, sem copiar personagem existente. Armas e acessórios separados ao lado. A referência precisa ser possível de modelar e animar."

- Prompt A (base e Espadachim): equilibre rosto de jovem adulto expressivo, trapos remendados e marca de Descartado, mesma pessoa na variante de espadachim, casaco curto assimétrico azul-carvão sobre linho, leve ombreira de metal, faixa e aço frio. Mostre os dois estados como folha consistente e a espada de recruta separada. Priorizar silhouette de costas.
- Prompt B (Cravo): colossal carcereiro de masmorra 1,45×, máscara de ferro assimétrica comprida com fenda vertical e tiras, pescoço grosso, torso largo, braços de força, sobretudo escuro muito gasto, chaves grandes, corrente enrolada no antebraço, machado de duas mãos e pátina ferrugem. Mostrar separadamente máscara intacta e rosto humano marcado da fase 2, mantendo mesma cabeça/armadura. Sem gore.
- Prompt C (trio de inimigos): três figuras no mesmo alinhamento: esqueleto descalço com trapos e mãos longas, besteiro encapuzado magro com besta mecânica, guarda escuro largo com escudo remendado. Diferenciar massas, altura e postura, detalhe de arma/rosto separado.
- Prompt D (keyframe do Poço): captura-alvo conceitual em câmera terceira pessoa sobre o ombro, jogador adulto de costas e Cravo no centro da arena a distância de combate, quatro pilares, arcos e correntes, pedra fria com luz âmbar localizada, silhuetas legíveis, magia mínima, luz e ambiente possíveis no motor. Sem texto, sem HUD artificial. Este é alvo de composição, não screenshot de jogo pronto.

## 8. Portões de qualidade (ordem de implementação)

| Marco visual | Resultado exigido |
| --- | --- |
| A0 — Baseline | Galeria e métricas da versão atual, com lista de materiais, rigs, clipes, assets e problemas observados. Arquitetura preservada; branch/fallback definido. |
| A1 — Dois pilotos | Descartado/Espadachim adultizado com geometria e identidade próprias + Cravo novo com máscara removível, animações testadas. Galeria turntable, poses, armas, antes/depois e screenshot com câmera real. Passar uma revisão independente da aparência; aprovação estética de Felipe antes de fabricar roster. |
| A2 — Roster inicial | Quatro classes base, duas únicas, três inimigos e boneco; todos identificáveis sem magia ou legenda, reconhecimento na câmera e controles preservados. Personalização funciona na criação e após troca de classe/reload. |
| A3 — NPCs e mapa | Bento, Zita e Tomé distintos; Poço e Patamar com pontos focais/variação de materiais e adereços, nenhum bloqueio novo de navegação. Prólogo e Roda coerentes com o visual. |
| A4 — Aceite | Jogada normal do prólogo até o Patamar, tela pequena, regressão de combate e saves, todas as animações relevantes sem interseções graves; métricas da página 10 e testes da 11. Um PR/etapa e documentação das decisões. Não publicar automaticamente fora do que Felipe autorizar. |

Rubrica visual (0–2 por item, meta pelo menos 10/12 e sem zero): (1) silhueta distinta de frente e costas; (2) anatomia e pose adultas, sem toy/chibi; (3) materiais e volumes legíveis sem depender de bloom; (4) identidade de Orvane/coerência narrativa; (5) controle/ataque legíveis na câmera efetiva; (6) qualidade compatível com desempenho. Revisor precisa olhar screenshots renderizados e justificar notas. A pontuação não substitui a opinião do jogador.

- [ ] Testar a cena com a versão anterior e a nova nas mesmas condições.
- [ ] Verificar 6 tons de pele, 8 de cabelo, 6 de tecido sem trocar valores do save; testar exemplos extremos e troca de classe.
- [ ] Confirmar todos os pontos de pega, esquivas, parry, bloqueio, troca de arma, morte e descanso; fase 2 de Cravo com máscara removida e sem peças flutuantes.
- [ ] Comparar leitura de ataque sem depender de efeitos; não alterar tempo/alcance. Regressão dos bugs de parede e aprimoramento separados das mudanças de arte.
- [ ] Confirmar métricas e orçamento de download; documentar aparelho real quando testado. Sem evidência de captura não há aprovação visual.

## 9. Como Felipe pode pedir a execução

"Claude, leia a página 09A (Redesign visual 3D) dentro do projeto Roda das Almas e execute A0 + A1. Use o código atual, não recomece o jogo. Quero os modelos realmente redesenhados e animados, com comparação no motor. Pare para eu avaliar a direção antes de produzir todos os outros personagens."
