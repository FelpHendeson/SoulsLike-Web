# 11. Plano de execução, testes e aceite

## Como trabalhar

- Um marco por vez, cada um em um PR pequeno o bastante para revisar, com imagens da tela no texto.
- Um marco só termina quando o jogo abre, roda e passa nos critérios. Não começar o próximo com o anterior quebrado.
- Primeiro a sensação, depois o conteúdo. O marco 2 precisa ser divertido com cubos e um inimigo.
- Decisão diferente da spec: registrar em `docs/decisoes.md` com o motivo e atualizar a página do Notion.

## Marcos

### 0. Fundação

Projeto, pastas, passo fixo, dados tipados, script de modelos, testes e integração contínua no GitHub.

- [ ] `npm run dev`, `build`, `test` e `e2e` funcionam em uma máquina limpa
- [ ] Os três pacotes de modelo são processados por um comando, com commit fixo
- [ ] Uma cena de teste mostra um personagem animado com contorno e sombreamento toon
- [ ] As specs estão copiadas em `docs/`

### 1. Mover e olhar

Personagem, câmera, colisão, três formas de controle e montagem de salas a partir da planta.

- [ ] Dá para andar por todo o Poço vazio com teclado, gamepad e toque
- [ ] A câmera nunca atravessa parede
- [ ] Teste de proporção do modelo decidido e registrado
- [ ] Metas de desempenho medidas e anotadas

### 2. Lutar

Fôlego, seis famílias de armas, esquiva, aparo, postura, crítico, mira, impacto, colono, besteiro e guarda.

- [ ] Todos os tempos batem com a página 03, com tolerância de um passo
- [ ] Vencer 3 colonos é possível sem levar dano, e apertar botões sem olhar perde para o guarda
- [ ] Aparo e esquiva perfeita têm som, imagem e recompensa claros

### 3. Fatia completa: prólogo e Poço

Painéis, primeiro sorteio, 4 classes base no estágio I, Roca, Fios, nível, morte, save, atalho, Cravo e refúgio.

- [ ] Alguém novo começa do zero e vence Cravo sem ajuda externa
- [ ] Fechar a página em qualquer momento e voltar não perde progresso nem refaz sorteio
- [ ] Tudo funciona no celular, inclusive os menus

**Parada para o Felipe jogar.** Ajustar a sensação antes de produzir o resto.

### 4. Sistemas de progressão

Roda completa, 19 Dons, forja, Essências, loja, equipamentos, classes únicas, técnicas compartilhadas, títulos e evoluções.

- [ ] Todas as técnicas das 6 classes funcionam em todos os estágios
- [ ] As chances medidas em 1 milhão de sorteios sem garantia ficam a até 0,2 ponto do publicado
- [ ] Cada item equipado muda números e aparência

### 5. Ossuário e Fundição

Inimigos, elites, Catraca e Bigorna.

- [ ] Cada zona é concluída com cada classe base
- [ ] Fuso, evolução II e evolução III funcionam no fluxo normal

Estado em 25/12/2026: o Ossuário, a Catraca e a evolução II estão no jogo, no [PR 3](https://github.com/FelpHendeson/SoulsLike-Web/pull/3). Falta a Fundição, que libera a evolução III. Diferenças da spec: a forja vai só até +3, e a janela da O3 para a arena não foi feita, porque as salas não são vizinhas.

### 6. Névoa e classes base novas

Save versão 2, modificadores, quatro famílias de armas, Lanceiro, Caçador, Evocador e Lutador, Ecos, Tarefas, Diário, Reações, Posturas, Mestre Ivo, Mesa Vazia, a zona da Névoa e Bruma.

- [ ] Um save da versão 1 abre na 2 sem perder nada
- [ ] As oito classes base passam na regra de equilíbrio da página 04
- [ ] Três Ecos em tela mantêm a meta de desempenho e a luta legível

### 7. Academia, subclasses e caminhos proibidos

Subclasse, terceiro caminho, Devorador, Apostador, Sem-Classe, Preceitos, Tecelagem, Dons novos, Cantigas, Relíquias, Nós, Comida, a Academia e Valência.

- [ ] Teste de combinações: toda dupla de classe e subclasse funciona, e nenhuma passa de 1,6× o dano médio na mesma curva
- [ ] As chances da página 17 conferem em 1 milhão de sorteios
- [ ] Cada sistema novo se apresenta em uma tela, e dá para ignorar todos

### 8. Catedral e finais

Othon, Aurel, Ilyra, Lembranças, estágio IV, missões, quatro finais e Nova Volta.

- [ ] Campanha completa do prólogo aos créditos, sem comando de teste
- [ ] Os quatro finais aparecem nas condições certas

### 9. Norte, Fendas e Fuso Infinito

Zona opcional, Último Inverno, Fendas de E a S, armas de Fenda, Fuso Infinito e o Primeiro Devolvido.

- [ ] Mil Fendas geradas por semente são todas possíveis de concluir
- [ ] Subir 20 andares seguidos não aumenta o uso de memória
- [ ] O Primeiro Devolvido luta com qualquer uma das 13 classes

### 10. Polimento e entrega

Equilíbrio, som, acessibilidade, PWA, créditos e publicação.

- [ ] Metas de desempenho atingidas em um Android e um iPhone reais
- [ ] Gamepad de Xbox e de PlayStation testados em aparelho real
- [ ] Nenhum erro no console durante a campanha

Publicar para o público só com o aval do Felipe.

## Testes automáticos

**Unidade:** fórmulas de dano e nível; Fôlego e Energia; ordem de checagem de golpe; acumulação e fim de estados; sorteio, garantia e repetição; compra e forja; migração de save.

**Dados:** todo ID citado existe; toda sala é alcançável; nenhuma sobreposição; toda porta liga salas encostadas; toda chave é obtida antes da porta que ela abre; todo inimigo respeita os avisos mínimos; as zonas somam 24 Fichas sem Névoa, Academia e Norte, e 42 com elas; 8 Lembranças, 12 páginas do Diário e 5 Gotas.

**Simulação:** um jogador automático mediano luta 200 vezes contra cada chefe, com cada classe, na curva esperada. Medir vitória e duração. Duração média a até 30% do alvo da página 07.

**Jogo real, com Playwright:** abrir, passar pelo prólogo, sortear, lutar, morrer, recuperar a Meada, descansar, subir de nível, recarregar e continuar. Repetir com toque emulado em 844 × 390 e com gamepad simulado. Tirar imagens de cada tela em desktop e celular.

## Revisão visual

A cada marco, olhar as imagens de verdade e responder: dá para ver o personagem contra o fundo? O golpe inimigo é legível sem som? Algum texto corta? Parece manhwa ou parece protótipo?

## O que testes não provam

Diversão, peso do golpe, conforto do toque e desempenho em aparelho real precisam de gente jogando. Os números destas specs foram conferidos com contas e uma simulação simples, ainda não em luta. Trate-os como ponto de partida bem calculado, e mude com registro.

## Riscos

| Risco | Sinal | Resposta |
| --- | --- | --- |
| Combate sem peso | Marco 2 não diverte | Parar conteúdo; ajustar impacto, avisos e som |
| Celular lento | Abaixo de 30 quadros por segundo no nível baixo | Menos luz e contorno; menos inimigos juntos |
| Conteúdo demais | Marco 5 se arrasta, ou os marcos 6 e 7 não fecham | Aplicar a ordem de cortes da página 01 |
| Visual infantil | Teste de proporção falha | Cor, luz e contorno mais duros; painel com enquadramento dramático |
| Toque desconfortável | Erros de botão em teste | Botões maiores, ajuda de mira e modo Jornada sugerido |
