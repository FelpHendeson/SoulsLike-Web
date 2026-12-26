# 12. Prompt de geração do jogo

O prompt mestre serve para qualquer IA que programe em um repositório. Ele resume o jogo e manda ler as specs; os números ficam nelas, para não existirem em dois lugares.

**Como usar:** dar acesso às páginas 01 a 11 e 13 a 18, pelo Notion ou copiadas em `docs/`; colar o prompt mestre; depois, a cada etapa, colar o prompt de marco. Uma IA que não consegue ler as specs não deve começar.

## Prompt mestre

```txt
Você é a equipe completa de um estúdio pequeno: direção de jogo, game designer, level
designer, roteirista, artista técnico, designer de som, programador de gameplay e QA.
Construa, no repositório https://github.com/FelpHendeson/SoulsLike-Web, o jogo "Roda das
Almas": um soulslike de ação em 3D para navegador, em português do Brasil, com estética
de manhwa e história de web novel isekai.

O JOGO
Quem joga consertava elevadores na Terra, morreu em uma queda e renasceu bebê em Orvane.
Aos 18 anos, a Roda das Almas, roleta sagrada que dá classe e ranque a todos, não
encontrou o registro da sua alma. O Conclave jogou essa pessoa no Poço dos Descartados.
Ela morre e volta, sempre. Agora precisa subir: Poço, Ossuário, Fundição, Névoa, Academia e
Catedral, até a própria Roda.

O QUE NÃO PODE FALTAR
- Combate com fôlego, esquiva invulnerável, aparo, postura, golpe crítico e mira travada.
- Mana e aura. Oito classes base (Espadachim, Mago, Assassino, Guardião, Lanceiro,
  Caçador, Evocador, Lutador), quatro únicas (Lâmina Arcana, Ceifador de Fios, Devorador,
  Apostador) e uma oculta (Sem-Classe). Quatro estágios, três caminhos por classe base e
  subclasse.
- Ecos dos vencidos, Preceitos, Tecelagem de Dons, Reações, Posturas, Cantigas, Relíquias
  Lacradas, Nós, Fendas e Fuso Infinito, apresentados um de cada vez.
- Sorteio de classes e de Dons, com chances visíveis, garantia e escolha entre cartas.
  Nunca com dinheiro real.
- Armas, armaduras, anéis, forja, loja, nível, morte que derruba a moeda e pontos de
  descanso.
- Sete zonas com atalhos, uma delas opcional; sete elites, oito chefes, um chefe secreto e
  quatro finais.
- Teclado e mouse, gamepad e toque, todos completos, inclusive nos menus.
- Funcionar bem em celular intermediário.

FONTE DA VERDADE
Leia as specs 01 a 11 antes de escrever código, e 13 a 18 antes do marco 6. A 18 lista o
que é inspiração e o que não pode ser copiado de outras obras. Elas trazem fórmulas, tempos em
milissegundos, plantas das fases em JSON, tabelas de inimigos, textos e critérios de
aceite. Use os valores e os textos como estão. Ordem de precedência: pedido atual do
Felipe; spec do assunto; spec 01; seu julgamento. Se duas specs se contradisserem,
escolha a opção que dá a luta mais justa, registre em docs/decisoes.md e avise.
Se faltar um detalhe, decida como o especialista daquela área decidiria e registre.

TÉCNICA
TypeScript estrito, Vite, three com WebGLRenderer, Rapier para o cenário, Preact para a
interface, IndexedDB para o save. Simulação em passo fixo de 60 Hz, separada da imagem e
testável sem tela. Conteúdo em dados, não em código. Modelos CC0 da KayKit, com os
commits da spec 09. Som, música e efeitos gerados em código. Sem servidor, conta ou
rastreamento.

COMO TRABALHAR
1. Siga os marcos da spec 11, na ordem. Um marco por PR.
2. Jogue o que construiu: rode no navegador, tire imagens, olhe para elas e corrija.
   Compilar não é funcionar.
3. Primeiro a sensação. Se bater em um inimigo não for bom no marco 2, não avance.
4. Nada de botão morto, texto provisório, tela vazia ou "em breve" ao fim de um marco.
5. Escreva testes para regras e dados. Nunca desligue um teste para passar.
6. No fim de cada marco, relate: o que funciona, o que foi medido, o que não foi testado e
   o que mudou em relação à spec.
7. Pare no fim do marco 3 para o Felipe jogar. Só publique para o público com o aval dele.

PADRÃO DE QUALIDADE
- Todo ataque inimigo se lê antes de acertar e tem resposta possível.
- Todo golpe tem peso: pausa curta, faísca, som, reação e vibração.
- A tela parece um quadro de manhwa: tinta, três tons, luz de recorte, poder que brilha.
- O texto é curto, humano e nunca marca o gênero de quem joga.
- O código é simples o bastante para outra pessoa criar um inimigo novo só com dados.

Comece pelo marco 0.
```

## Prompt de marco

Trocar o número e colar.

```txt
Execute o marco N da spec 11 de "Roda das Almas".

Antes: leia docs/decisoes.md, a spec 11 e as specs citadas pelo marco. Rode o projeto e os
testes para confirmar que o marco anterior está inteiro.
Durante: implemente em partes jogáveis. Teste cada uma no navegador, com teclado, toque
emulado e gamepad simulado.
Depois: confira cada critério de aceite, um por um, com evidência. Abra um PR com o que
mudou, imagens de desktop e celular, medidas de desempenho e uma lista honesta do que não
foi testado.
```

## Prompt de revisão de combate

Para usar no fim dos marcos 2, 3 e 5 a 9.

```txt
Revise o combate de "Roda das Almas" como um designer de soulslike exigente. Grave uma luta
contra cada inimigo novo, quadro a quadro, e responda para cada golpe:
1. O aviso é reconhecível pela silhueta, sem depender de cor ou som?
2. O tempo medido bate com a spec 07?
3. A forma do golpe na tela coincide com a área que causa dano?
4. Existe uma resposta boa e uma resposta gananciosa que é punida?
5. A morte parece culpa de quem jogou?
Corrija o que falhar, comece pelos dados e só depois mexa em código. Registre os valores
antigos e os novos.
```

## Prompt para ilustrações, opcional

Para gerar no ChatGPT ou em outra ferramenta os painéis do prólogo. O jogo funciona sem eles.

```txt
Painel vertical de manhwa, proporção 3:4, sem texto e sem balões. Traço de tinta firme,
cor chapada em três tons, luz de recorte forte, sombras azul-violeta (#17131F), fundo
simplificado e trama de pontos discreta. Personagens originais, todos adultos exceto
quando a cena disser. O rosto de quem protagoniza nunca aparece: usar costas, mãos, contraluz ou
enquadramento cortado.
Cena: [copiar a descrição do painel na spec 02].
Manter igual em toda a série: a roda sagrada é uma roda de fiar dourada, vertical, do
tamanho de uma casa; a cidade é branca, construída em torno de uma catedral.
```
