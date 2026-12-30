# Banco de perguntas: as não essenciais

Continuação de `perguntas.md`, no mesmo formato. Leia só no modo Completa, ou quando o pedido tornar necessária uma destas perguntas. Os padrões por tipo de vídeo e o índice estão em `perguntas.md`.

## Propósito

### P2 · Público

- **Pergunte quando:** modo completo e o pedido não diz quem assiste.
- **Pergunta:** "Quem vai assistir?"
- **Por que importa:** o público define o vocabulário, a velocidade dos cortes, o tamanho do texto e a música. Famílias e pessoas mais velhas leem mais devagar e preferem cortes mais longos; quem rola o feed decide em segundos se continua.
- **Opções:**
  - A) Público geral nas redes.
  - B) Quem já conhece a marca (alunos, clientes, famílias, equipe).
  - C) Profissionais e empresas.
  - D) Crianças, com os pais junto.
- **Recomendada:** pelo pedido; sem pista, A para redes e B para evento de escola, empresa ou comunidade.
- **No plano:** `brief.audience`; com público mais velho ou infantil, texto 20% maior e planos mais longos.

## Forma

### F2 · Estrutura

- **Pergunte quando:** modo completo e o pedido não traz roteiro.
- **Pergunta:** "Como a história se organiza?"
- **Por que importa:** o espectador acompanha tensão e alívio. A estrutura decide onde fica o clímax, onde cabe o silêncio e onde a marca aparece.
- **Opções:**
  - A) Trailer em três atos: apresenta o mundo, a tensão cresce, clímax, cartela. No espectador: expectativa que vira vontade de ver.
  - B) Problema, solução, prova e chamada. No espectador: identificação e confiança.
  - C) Vitrine: uma sequência de momentos, produtos ou benefícios no mesmo ritmo. No espectador: variedade e energia.
  - D) Jornada contínua: um percurso só, como se a câmera não parasse. No espectador: imersão e calma.
  - E) Clipe musical: as imagens obedecem à música. No espectador: sensação acima de informação.
- **Recomendada:** pela tabela.
- **No plano:** `scenes[].purpose` e a ordem das cenas.

### F3 · Ritmo

- **Pergunte quando:** modo completo.
- **Pergunta:** "Qual é o ritmo dos cortes?"
- **Por que importa:** planos curtos prendem a atenção e dão energia; planos longos deixam o espectador observar e sentir. Em 75 anos de Hollywood, os planos ficaram mais curtos e com mais movimento, um jeito de controlar a atenção da plateia (Cutting e colegas, 2011). Com IA, cada corte é mais um clipe: ritmo também é custo.
- **Opções:**
  - A) Contemplativo: planos de 4 a 6 s. No espectador: calma, beleza, tempo para sentir.
  - B) Médio: um corte a cada 2 a 4 s. No espectador: fluido, nem lento nem cansativo.
  - C) Acelerado: cortes de 1 a 2 s, na batida. No espectador: energia e urgência; cansa se durar muito.
  - D) Crescente: começa lento e acelera até o clímax. No espectador: tensão que se acumula, o ritmo dos trailers.
- **Recomendada:** pela tabela.
- **No plano:** `scenes[].duration_s`, `motion.transition_default`, `banned`.

## Imagem

### I3 · Luz

- **Pergunte quando:** modo completo e há clipes ou imagens geradas. Com fotos e vídeos reais, a luz já vem neles; use só para escolher o material.
- **Pergunta:** "Como a luz deve se comportar?"
- **Por que importa:** a luz diz o que sentir antes de qualquer palavra. Luz alta e suave (high key) deixa tudo claro e otimista; luz baixa com sombras fundas (low key) cria drama e mistério. A direção também conta: contraluz desenha contornos e dá ar épico; luz vinda de baixo assusta.
- **Opções:**
  - A) Low key com contraluz. No espectador: drama, suspense, mistério.
  - B) High key. No espectador: otimismo, leveza, transparência.
  - C) Hora dourada: sol baixo, quente e lateral. No espectador: nostalgia, romance, esperança.
  - D) Luz mágica: feixes atravessando névoa ou poeira. No espectador: encanto, sagrado, fantasia.
  - E) Noite com neon. No espectador: modernidade, energia noturna, tecnologia.
- **Recomendada:** a que combina com a paleta: A com escuro e intenso, C com quente e nostálgico, B com vibrante e pastel.
- **No plano:** a luz em `look.medium` e em cada prompt.

### I4 · Acabamento da imagem

- **Pergunte quando:** modo completo e há imagem filmada ou fotografada, gerada ou real. O acabamento é sempre grátis: sai em código, por cima da imagem.
- **Pergunta:** "Que acabamento a imagem deve ter?"
- **Por que importa:** o tratamento de cor (grading) é o filtro que une clipes de origens diferentes numa cara só. Também sinaliza época e gênero: grão de película lembra cinema e memória; imagem limpa lembra produto e tecnologia.
- **Opções:**
  - A) Película: grão fino e vinheta leve. No espectador: cinema, memória, autenticidade.
  - B) Limpo e digital. No espectador: moderno, preciso, tecnológico.
  - C) Teal & orange: sombras azul-esverdeadas, pele e luzes alaranjadas. No espectador: aventura e ação; as pessoas saltam do fundo porque são cores opostas.
  - D) Bleach bypass: pouca cor e preto forte. No espectador: cru, duro, guerra.
  - E) Film fade: pretos lavados e luz quente. No espectador: lembrança de família, anos 70.
  - F) Preto e branco. No espectador: atemporal, sério, memória.
- **Recomendada:** pela tabela.
- **No plano:** `look.depth`, `look.ground.texture`, `notes_for_producer` (grão e vinheta em %, LUT e intensidade).

## Câmera

### C1 · Linguagem de câmera

- **Pergunte quando:** modo completo e há clipes gerados.
- **Pergunta:** "Como a câmera deve se comportar?"
- **Por que importa:** onde a câmera está e como ela se move decide a relação de quem assiste com o que vê. O ângulo muda como julgamos o personagem (Kraft, 1987): filmado de baixo, ele tende a parecer mais forte e, de cima, menor. Aproximar devagar aumenta a intensidade; câmera na mão dá urgência. Os modelos de vídeo fazem bem um movimento simples por clipe; coreografias complicadas costumam sair erradas.
- **Opções:**
  - A) Épica: planos gerais amplos, drone ou grua, câmera baixa nos heróis, aproximação lenta. No espectador: grandeza, aventura, poder.
  - B) Íntima: closes, lente longa, fundo desfocado, pouco movimento. No espectador: emoção e proximidade.
  - C) Documental: câmera na mão, planos médios, luz natural. No espectador: verdade, urgência, presença.
  - D) Contemplativa: planos fixos, simetria, quase sem movimento. No espectador: calma, observação, ar de arte.
  - E) Dinâmica: travellings rápidos, giros, a câmera passando por objetos. No espectador: energia e juventude.
- **Recomendada:** pela tabela.
- **No plano:** `motion.camera`, as palavras de câmera de cada prompt, a lente em mm no `look.medium`.

### C2 · Velocidade

- **Pergunte quando:** modo completo e há clipes gerados.
- **Pergunta:** "Algum momento em câmera lenta?"
- **Por que importa:** câmera lenta dá peso e beleza e muda o julgamento de quem assiste: num estudo publicado na PNAS, a mesma ação vista em câmera lenta pareceu mais intencional (Caruso e colegas, 2016). Use no momento que deve parecer decisivo.
- **Opções:**
  - A) Tempo real em tudo. No espectador: naturalidade.
  - B) Câmera lenta no clímax. No espectador: peso, emoção, "este é o momento".
  - C) Rampas de velocidade (acelera e freia). No espectador: energia de esporte e ação.
- **Recomendada:** pela tabela.
- **No plano:** a câmera lenta vai no prompt ("in slow motion"); `generation.use.speed` fica em 0.8 ou mais, porque abaixo disso o clipe de 24 fps engasga. `output.fps`: 24 para cinema, 30 para redes.

## Som

### S3 · A música no clímax

- **Pergunte quando:** modo completo, há música e há momento-herói.
- **Pergunta:** "No momento mais forte, o que a música faz?"
- **Por que importa:** trailers usam três truques: abaixar a música para o som do momento aparecer, cortar tudo um instante antes do impacto, ou crescer até explodir junto. O silêncio total é o mais dramático, mas, se passar de um segundo, parece defeito.
- **Opções:**
  - A) Abaixa e volta (ducking): cai uns 10 dB enquanto o som do momento domina e volta em seguida. No espectador: impacto sem perder o fio.
  - B) Silêncio de até 1 s antes do impacto. No espectador: suspense máximo, com risco de parecer erro.
  - C) Cresce e explode junto. No espectador: euforia, catarse.
  - D) Termina antes da cartela, que fica em silêncio. No espectador: peso, solenidade.
- **Recomendada:** pela tabela; A quando há um som forte no clímax (rugido, explosão, voz).
- **No plano:** a estrutura de `audio.music.prompt` e `notes_for_producer` com os segundos do ducking ou do silêncio.

### S4 · Efeitos sonoros

- **Pergunte quando:** modo completo.
- **Pergunta:** "Quanto desenho de som?"
- **Por que importa:** efeitos dão peso ao que se vê: um impacto grave faz um corte parecer enorme; vento e passos fazem o espectador estar lá. Um impacto forte é a soma de camadas no mesmo instante: um grave longo, um estalo curto e o som do objeto.
- **Opções:**
  - A) Cinematográfico: whooshes nas transições, impactos graves, subidas antes do clímax. No espectador: peso de trailer.
  - B) Natural: ambiente e ações (vento, mar, passos, multidão). No espectador: imersão e realismo.
  - C) Os dois.
  - D) Mínimo: só a música. No espectador: limpo, institucional.
- **Custo:** biblioteca, sintetizados e efeitos de banco livre (Freesound, pelo Openverse) são grátis; efeito gerado por IA custa US$ 0,0025 por segundo.
- **Recomendada:** pela tabela.
- **No plano:** `scenes[].sfx`.

### S6 · Legendas

- **Pergunte quando:** há narração.
- **Pergunta:** "Legendas na tela?"
- **Por que importa:** nas redes, muita gente assiste sem som; a legenda garante a mensagem.
- **Opções:** A) Sim, no vídeo. B) Não.
- **Recomendada:** A para redes; B para telão.
- **No plano:** `audio.captions`.

## Acabamento

### A1 · Texto na tela

- **Pergunte quando:** o pedido não traz os textos.
- **Pergunta:** "Como o texto aparece?"
- **Por que importa:** o texto é a voz de quem assiste sem som e precisa de tempo para ser lido: meio segundo mais 0,3 s por palavra. E nunca é gerado pela IA dentro do clipe, onde sai torto: entra por código, nítido.
- **Opções:**
  - A) Cartelas entre cenas: frases curtas em tela escura. No espectador: pausa e suspense, o trailer clássico.
  - B) Frases sobre a imagem. No espectador: ritmo contínuo, estilo redes.
  - C) Só a cartela final. No espectador: imersão até a chamada.
  - D) Nenhum texto.
- **Recomendada:** pela tabela. Em A e B, ofereça escrever as frases ou usar as do usuário.
- **No plano:** `scenes[].on_screen_text`, cenas de cartela.

### A2 · Tipografia

- **Pergunte quando:** o pedido e a marca não definem a fonte.
- **Pergunta:** "Que personalidade a letra deve ter?"
- **Por que importa:** leitores atribuem personalidade às fontes de forma consistente (Brumberger, 2003). A mesma frase numa romana clássica soa épica; numa geométrica, moderna; numa manuscrita, pessoal.
- **Opções:**
  - A) Serifada clássica (Cinzel, Playfair Display, EB Garamond). No espectador: tradição, elegância, épico.
  - B) Sem serifa geométrica (Montserrat, Poppins, Outfit). No espectador: moderno, limpo, confiável.
  - C) Condensada de impacto (Oswald, League Gothic, Archivo Black). No espectador: urgência, esporte, ação.
  - D) Manuscrita. No espectador: pessoal, romântico, convite.
  - E) A fonte da marca.
- **Recomendada:** pela tabela; E quando a marca tem fonte publicada.
- **No plano:** `look.fonts`; fonte livre baixada quando não for embutida.

### A3 · Atmosfera e partículas

- **Pergunte quando:** modo completo. Nas cenas geradas, a partícula vai no prompt; nas cenas sem IA, sai desenhada em código por cima da imagem (névoa, poeira, neve, confete), de graça.
- **Pergunta:** "Algo no ar?"
- **Por que importa:** névoa e partículas dão profundidade e clima: a névoa esconde o que vem e vira mistério; poeira num feixe de luz parece magia; brasas sugerem perigo. Sem motivo, viram enfeite genérico, por isso o padrão é não usar.
- **Opções:**
  - A) Nada, ar limpo.
  - B) Poeira dourada em feixes de luz. No espectador: magia, nostalgia, sagrado.
  - C) Névoa ou neblina. No espectador: mistério e profundidade.
  - D) Brasas e faíscas. No espectador: perigo, batalha, energia.
  - E) Neve ou chuva. No espectador: silêncio e melancolia com neve; drama e renovação com chuva.
  - F) Bokeh, brilhos ou confete. No espectador: festa, sonho, celebração.
- **Recomendada:** pela tabela; A quando o tom não pede.
- **No plano:** prompts das cenas e `banned` (a escolha libera a partícula).

### A4 · Transições

- **Pergunte quando:** modo completo.
- **Pergunta:** "Como uma cena passa para a outra?"
- **Por que importa:** a transição é pontuação. O corte seco é o mais usado no cinema porque mantém o ritmo; as outras dizem algo a mais e cansam se repetidas. Todas saem em código, de graça; a HyperFrames tem dezenas prontas, como zoom cinematográfico, divisão cromática e corte congelado na batida.
- **Opções:**
  - A) Corte seco. No espectador: ritmo, cinema.
  - B) Fusão. No espectador: passagem de tempo, sonho, memória.
  - C) Fade para preto. No espectador: pausa, capítulo, peso.
  - D) Gráficas (giro rápido, zoom, glitch). No espectador: energia, estilo redes.
- **Recomendada:** pela tabela.
- **No plano:** `motion.transition_default`, `scenes[].transition_out`.

### A5 · Marca

- **Pergunte quando:** há marca, cliente ou logo no pedido e ele não diz onde aparece.
- **Pergunta:** "Onde a marca aparece?"
- **Por que importa:** em anúncio, mostrar marca e mensagem cedo ajuda a lembrança, porque boa parte do público sai nos primeiros segundos. Em teaser, a convenção é "X apresenta" na abertura e o título no fim. Logo demais tira o clima.
- **Opções:**
  - A) Abertura curta ("X apresenta") e chamada no fim.
  - B) Só no fim.
  - C) No início e no fim.
  - D) Marca d'água discreta o tempo todo.
- **Recomendada:** pela tabela.
- **No plano:** cenas de abertura e final, `brief.user_assets`.

## Produção

### R2 · Restrições

- **Pergunte quando:** modo completo, ou o pedido envolve pessoas, crianças, marcas ou obras conhecidas.
- **Pergunta:** "Tem algo que não pode aparecer?"
- **Por que importa:** os modelos recusam nomes de marcas, personagens e pessoas reais, e muitos trocam crianças por adultos. Por isso eu descrevo o que se vê ("um leão dourado gigante") e mostro crianças de costas ou em silhueta. Outras restrições (concorrente, rosto de aluno, cor proibida) precisam ser ditas agora.
- **Opções:**
  - A) O padrão seguro: sem nomes protegidos nos prompts, crianças de costas ou em silhueta, sem texto gerado pela IA.
  - B) Tenho restrições: descreva.
- **Recomendada:** A.
- **No plano:** `brief.must_avoid`, `banned`.
