---
name: video-planning
description: Regras do fluxo video-director para planejar um vídeo - escolher o modo de cada cena pelo princípio de economia (código grátis, material do cliente, ou imagem, clipe, voz, música e efeitos por IA no OpenRouter), escrever os prompts de geração, caber no teto de custo, preencher videos/<id>/plan.json sem deixar nada para o produtor adivinhar, revisar o plano e aplicar alterações pontuais. Use ao criar, alterar ou revisar um plano de vídeo.
---

# Planejamento de vídeo

O plano é o único briefing do produtor, que não vê a conversa. Tudo o que muda o resultado precisa estar escrito, com números no lugar de adjetivos. Modelos completos e válidos (leia só o do tipo do vídeo):
- `C:/Users/matheus.pires/.kiro/video-workflow/templates/plan.example.json`: vídeo todo em código, com narração.
- `C:/Users/matheus.pires/.kiro/video-workflow/templates/plan.example-ai.json`: teaser cinematográfico com imagem e clipes por IA, música e efeitos gerados, efeitos sintetizados e versão 9:16.

## Autonomia

As perguntas ao usuário acontecem antes do plano, na skill `video-writers-room`, que grava as decisões em `videos/<id>/BRIEFING.md`. Daqui em diante o fluxo segue até o MP4 sem perguntas: o que o pedido e o `BRIEFING.md` não dizem, você decide pelos padrões abaixo e registra em `brief.assumptions`. Nunca peça arquivos ao usuário: procure o material na internet (seção Material) ou gere.

## Do briefing ao plano

Cada decisão do `BRIEFING.md` (perguntas da skill `video-writers-room`) vira campos do plano por esta tabela:

| Pergunta | Campos do plano | Como traduzir |
|---|---|---|
| P1 Objetivo | `brief.goal`, `brief.cta` | uma frase sobre o que o espectador sente ou faz no fim |
| P2 Público | `brief.audience` | público mais velho ou infantil: texto 20% maior e planos mais longos |
| P3 Plataforma | `output`, `output.variants`, `audio.captions`, `notes_for_producer` | 9:16 nativo ou variante `fit: "blur"`; redes: mix em -14 LUFS com pico real até -1 dBTP e texto na área segura; telão: -16 LUFS |
| P4 Chamada | `brief.cta`, `on_screen_text` da última cena | o texto exato, revisado |
| F1 Duração | `output.duration_s`, número de cenas | uma ideia por cena de 2 a 10 s |
| F2 Estrutura | `scenes[].purpose` e a ordem | um ato por grupo de cenas; clímax antes da cartela |
| F3 Ritmo | `scenes[].duration_s`, `motion.transition_default`, `banned` | crescente: cenas encurtando de 5 para 2 s até o clímax |
| I0 IA | `scenes[].mode`, `mode_reason`, `brief.assumptions` | sem IA: só `code` e `user_asset`; IA só onde precisa: `ai_image` ou `ai_video` só nas cenas que o código e o material real não resolvem |
| I1 Estilo | `look.medium`, `look.generation_style`, `scenes[].mode` | o estilo em números: material, lente, grão, luz |
| I2 Paleta | `look.ground`, `look.ink`, `look.accent`, `look.generation_style`, `banned` | 2 ou 3 cores em hex e um acento só no que importa |
| I3 Luz | `look.medium`, prompts | direção, dureza e temperatura da luz em palavras de prompt |
| I4 Acabamento | `look.depth`, `look.ground.texture`, `notes_for_producer` | grão e vinheta em %; LUT `teal-orange-blockbuster`, `bleach-bypass` ou `film-fade` com intensidade, ou grade por parâmetros |
| C1 Câmera | `motion.camera`, prompts, lente no `look.medium` | um movimento por clipe ("slow push-in", "static locked-off", "low angle"); tremida e zoom brusco em código, por cima do clipe |
| C2 Velocidade | prompt da cena, `generation.use.speed`, `output.fps` | câmera lenta pedida no prompt ("in slow motion"); `use.speed` de 0.8 para cima; 24 fps para cinema, 30 para redes |
| C3 Herói | modelo da cena-herói, `notes_for_producer` | a faixa escolhida ou a que o usuário pediu para o herói; diga se a sobra paga refazer essa cena |
| S1 Música | `audio.music.prompt` ou os termos da busca, `audio.music.gain_db` | gênero, instrumentos, BPM, tom e estrutura com os segundos; nada de marca ou vídeo no prompt |
| S2 Fonte da música | `audio.music.source`, `audio.music.file`, `brief.user_assets` | gerada: `"generated"`; livre ou do usuário: `"user"` com o arquivo baixado por `plan.mjs asset`, a licença em `notes` e o crédito na cartela quando a licença pedir |
| S3 Clímax | `audio.music.prompt`, `notes_for_producer` | ducking: "-10 dB de X a Y s"; silêncio: no máximo 1 s; com música livre, recorte a faixa com `ffmpeg` antes de registrar, para o clímax dela cair no herói |
| S4 Efeitos | `scenes[].sfx` | impactos como camadas no mesmo `at_s`; biblioteca e sintetizados são grátis |
| S5 Voz | `audio.narration`, `scenes[].narration` | `"generated"`, `"kokoro"` (grátis) ou `"user"`; até 2,3 palavras por segundo |
| S6 Legendas | `audio.captions` | estilo com fonte, tamanho, cor e posição |
| A1 Texto | `scenes[].on_screen_text`, cenas de cartela | 0,5 s + 0,3 s por palavra |
| A2 Tipografia | `look.fonts` | fonte livre baixada quando não for embutida |
| A3 Atmosfera | prompts, `visual` das cenas em código, `banned` | a escolha libera a partícula que `banned` proibiria; em código, diga tamanho, quantidade, velocidade e cor |
| A4 Transições | `motion.transition_default`, `scenes[].transition_out` | a escolhida vira o padrão; exceções só com motivo |
| A5 Marca | cenas de abertura e final, `brief.user_assets` | onde o logo entra, por quanto tempo e em que tamanho |
| R1 Material | `brief.user_assets` | o passo Material do diretor |
| R2 Restrições | `brief.must_avoid`, `banned` | uma restrição por item |
| R3 Orçamento | `budget.cap_usd`, `notes_for_producer` | o valor escolhido, até o limite de `config`; em `notes_for_producer`, quantas refações o orçamento paga e a ordem, com a cena-herói primeiro (zero quando o usuário escolheu só gerar), para o revisor e o produtor saberem a folga |
| R4 Faixa | `scenes[].generation.model`, `generation.resolution` | o modelo e a resolução da faixa escolhida em `modelos.md`; faixas por cena quando o usuário pediu |

## Princípio de economia, cena a cena

Para cada cena, escolha o modo mais barato que fica bom:

| A cena precisa de | Modo | Custo |
|---|---|---|
| texto, números, gráficos, ícones, diagramas, interface, formas, cartela final, logo animado | `code` | grátis |
| foto, vídeo, tela ou logo do cliente | `user_asset` | grátis |
| cena fotorrealista ou ilustrada parada ou com movimento suave (paisagem, objeto, retrato estilizado) | `ai_image` com push-in, pan ou parallax | US$ 0,01 a 0,04 por imagem |
| ação filmada: pessoas, animais, natureza em movimento, câmera voando, luz e partículas reais | `ai_video` | cerca de US$ 0,03 por segundo em 720p |

- Texto que precisa ser lido nunca é gerado por IA: entra em código por cima da imagem ou numa cartela.
- Áudio: efeitos da biblioteca e sintetizados são grátis; voz por IA custa menos de US$ 0,01 por vídeo; música por IA custa US$ 0,04 ou 0,08; efeito gerado custa US$ 0,0025 por segundo.
- Registre em `mode_reason` por que o modo grátis não serve quando escolher um modo pago.

## Caber no teto

O teto por versão do plano é `budget.cap_usd` (padrão US$ 1,50, máximo em `C:/Users/matheus.pires/.kiro/video-workflow/config/video-workflow.json`). Quando o usuário deu um orçamento na sala de roteiristas (`video-writers-room`), o teto é esse valor. `node C:/Users/matheus.pires/.kiro/video-workflow/tools/generate.mjs estimate <id>` soma o custo com os preços do dia e reserva 10% de margem. Se não couber, reduza nesta ordem até caber, sem perguntar, mas sem trocar a faixa de preço que o usuário escolheu; se só trocando a faixa couber, o diretor pergunta:
1. resolução 720p (o render final sai em 1080p mesmo assim);
2. modelo mais barato (`node C:/Users/matheus.pires/.kiro/video-workflow/tools/generate.mjs models --type video --max 0.05`);
3. clipes mais curtos, cobrindo só o tempo da cena;
4. trocar `ai_video` por `ai_image` com movimento nas cenas de menos ação;
5. trocar por `code`.

A folga para refazer clipes é a que o usuário escolheu no orçamento, registrada em `notes_for_producer`. Sem essa escolha, deixe pelo menos 10% do teto para o produtor refazer o clipe mais importante.

## Modelos

Consulte preços e capacidades com `node C:/Users/matheus.pires/.kiro/video-workflow/tools/generate.mjs models --type video|image|speech|music`. Padrões:

| Uso | Modelo | Observação |
|---|---|---|
| vídeo, padrão | `google/veo-3.1-lite` | 720p US$ 0,03/s sem áudio; durações 4, 6 ou 8 s; aceita primeiro quadro |
| vídeo, durações livres | `x-ai/grok-imagine-video-1.5-lite` | 720p US$ 0,03/s; 1 a 15 s |
| vídeo, mais qualidade | `google/veo-3.1-fast` (US$ 0,08/s em 720p), `minimax/hailuo-3-max` | só se couber no teto |
| imagem | `black-forest-labs/flux-3-image-klein` | cerca de US$ 0,01; aceita seed |
| voz pt-BR | `microsoft/mai-voice-2.1-flash` | vozes `pt-BR-Luana`, `pt-BR-Harper` (femininas), `pt-BR-Caio`, `pt-BR-Pedro`, `pt-BR-Rafael`, `pt-BR-Grant` (masculinas), com o sufixo `:MAI-Voice-2.1-Flash` |
| efeito sonoro | `bytedance-seed/seed-audio-1-0` | descreva o som; até 30 s |
| música | `google/lyria-3-pro-preview` (US$ 0,08, duração livre) ou `google/lyria-3-clip-preview` (US$ 0,04, sempre 30 s) | |

## Prompts de geração

- Em inglês, visuais e concretos: assunto, ação, enquadramento, lente, câmera, luz, cor, clima, o que acontece em cada segundo quando importa.
- Um assunto principal e uma ação por clipe. Câmera explícita: "static locked-off", "slow push-in", "low tracking shot moving left to right".
- `look.generation_style` vai na frente de todo prompt de imagem e vídeo, e `look.generation_negative` no fim ("Avoid: ..."). Use os dois para manter o mesmo visual em todas as cenas e não repita o estilo em cada prompt.
- Nunca cite marcas, franquias, obras, personagens protegidos ou pessoas reais: descreva o que se vê ("a giant golden lion", não o nome do personagem). Os provedores recusam ou bloqueiam esses pedidos.
- Crianças e adolescentes: vários modelos recusam ou trocam por adultos. Mostre-os de costas, em silhueta ou em plano geral, sem close de rosto, e escreva "young teenagers" em vez de idade exata.
- Para manter um personagem ou lugar igual entre cenas, gere uma `ai_image` e use-a como `first_frame` do clipe seguinte.
- `generation.duration_s` precisa ser uma duração aceita pelo modelo e cobrir a cena: `(duration_s - use.start_s) / use.speed >= duration_s da cena`. Sobras são cortadas.
- `use.speed` entre 0.5 e 2 deixa o clipe em câmera lenta ou acelerado; `use.start_s` pula o começo do clipe.
- `generate_audio: false`, a menos que o som nativo do clipe seja o som da cena. Sai mais barato e o som é montado à parte. Exceção: modelos que sempre geram áudio (hoje `heygen/heygen-video-1`) recusam `false` e derrubam a produção; neles use `true`, e o clipe entra mudo (`muted`).
- `seed` fixa: mantém o resultado reproduzível. O produtor troca a seed quando precisa refazer.
- Música (Lyria): descreva só a música (gênero, instrumentos, BPM, tom, clima e a estrutura com os segundos). Citar vídeo, IA, produto ou marca faz o pedido ser recusado.
- Efeito gerado: o som exato e o que não deve ter, por exemplo "close deep lion roar, aggressive, single roar, no music, no voices".

## Som em camadas

Cada item de `scene.sfx` tem `source`:
- `bundled`: biblioteca grátis (`name`: chime, click, click-soft, error, glitch-1, glitch-2, glitch-3, impact-bass-1, impact-bass-2, key-press, notification, ping, pop, riser, sparkle, typing, whoosh, whoosh-short, whoosh-cinematic).
- `synth`: grátis, feito com FFmpeg. `recipe`: `sub_drop` (queda grave, `freq_hz: [inicio, fim]`), `sub_hit` (impacto grave, `freq_hz`), `noise_riser` (subida de ruído), `silence`. Exige `duration_s`.
- `generated`: pago, por IA (`prompt`, `duration_s` até 30 s).
- `user`: um áudio de `brief.user_assets` (`asset`).

Todos têm `at_s` (desde o início da cena) e `gain_db` opcional. Um impacto forte, como um rugido, é a soma de camadas no mesmo `at_s`: o som gerado, um `sub_drop` de 30 a 50 Hz e um impacto curto da biblioteca. Silêncio dramático: deixe 1 s sem efeitos e escreva em `notes_for_producer` que a música cai a zero nesse trecho.

## Material da marca ou do cliente

1. Pesquise na web (`web_search`) o site, o Instagram e o Linktree pelo nome do cliente e confira se é o cliente certo (cidade, área, nome exato).
2. Capture a página com `node C:/Users/matheus.pires/.kiro/video-workflow/tools/hf.mjs <id> capture <url>`. Ela salva logos, ícones, imagens, cores e fontes em `videos/<id>/capture*/`. Abra as imagens para escolher.
3. Copie o escolhido com `node C:/Users/matheus.pires/.kiro/video-workflow/tools/plan.mjs asset <id> --from "<arquivo da captura>"` ou baixe direto com `--url "<https://...>"`.
4. Logo em baixa resolução ou com fundo: use assim mesmo, em tamanho moderado, e registre em `notes_for_producer` o tratamento (máscara por luminância, cor sólida, fundo removido com `remove-background`).
5. Fontes fora das embutidas: baixe o arquivo .ttf ou .woff2 de uma fonte livre (por exemplo do repositório `google/fonts` no GitHub, pasta `ofl/<nome>`) com `asset --url` e informe em `look.fonts.*.file`.
6. Nada encontrado: o nome escrito na fonte do título. Registre a suposição.

## Como preencher cada campo

- `brief.request`: o pedido, copiado, seguido do parágrafo "Decisões do usuário na sala de roteiristas:" quando houve entrevista. `brief.goal`: o que o espectador sente ou faz no fim.
- `output`: 1920x1080 (16:9), 1080x1920 (9:16) ou 1080x1080, fps 24 (cinema) ou 30. `duration_s` é a soma das cenas. Pedido de "também em 9:16": `output.variants: [{"name": "9x16", "width": 1080, "height": 1920, "fit": "blur"}]` (quadro inteiro sobre fundo desfocado; use `"fit": "crop"` com `focus_x` quando o assunto fica sempre no mesmo lugar).
- `look`: `medium` com números (material, lente, grão, luz). Cores em hex. Fontes embutidas: Inter (400, 700, 900), Montserrat, Outfit, Nunito, Oswald, League Gothic, Archivo Black (400), Space Mono, IBM Plex Mono, JetBrains Mono, EB Garamond, Playfair Display, Source Code Pro, Noto Sans JP, Roboto, Open Sans, Lato e Poppins. `grid` com margens: texto importante dentro da área segura de 80% (192 px das laterais e 108 px de cima e de baixo em 1920x1080).
- `objects`: o que o espectador precisa reconhecer, com material, medidas e cores.
- `motion`: curvas e durações em frames; `stagger_frames`; transição padrão.
- `scenes`: uma ideia por cena, de 2 a 10 s; `start_s` encadeado.
  - `visual`: o que aparece, onde (x e y em px ou %), tamanho, cor e material.
  - Texto cabe na largura: em Archivo Black cada caractere ocupa cerca de 0,7 do tamanho da fonte; em Inter 700, 0,55; em serifas de título, 0,6.
  - `hero_move`: o movimento principal, com tempo e curva.
  - `on_screen_text`: `{ "id": "t1", "text": "...", "at_s": 0.3, "role": "display|body|label|cta" }`. Cada texto precisa de 0,5 s + 0,3 s por palavra até o fim da cena. Tamanho mínimo: 2,6% do lado menor (28 px em 1080).
  - `narration`: o texto falado, até 2,3 palavras por segundo da cena. Números por extenso.
  - `transition_out`, `assets` e `qa` (2 a 4 critérios conferíveis num quadro do meio da cena, verdadeiros nesse instante).
- `audio.narration`: `{"enabled": true, "source": "generated", "voice": "pt-BR-Luana:MAI-Voice-2.1-Flash"}` é o padrão (voz natural, menos de US$ 0,01). Sem chave do OpenRouter: `{"source": "kokoro", "voice": "pf_dora"}` (local e grátis). Ou `"source": "user"` com `file`.
- `audio.music`: `{"enabled": true, "source": "generated", "prompt": "...", "duration_s": <duração do vídeo>, "gain_db": -12, "duck_under_voice": true}`. Com narração, `gain_db` -18 e `duck_under_voice: true`. Sem música só se o pedido disser.
- `audio.captions`: legendas a partir da narração; `style` com fonte, tamanho, cor, fundo e posição.
- `banned`: os padrões abaixo que se aplicam, mais o que o pedido proíbe.
- `budget`: `cap_usd` (o orçamento do usuário, ou 1.5) e `estimated_usd` copiado do estimate.
- `notes_for_producer`: decisões que não cabem nos outros campos.

## Proibidos por padrão

Copie para `banned` os que se aplicam. O pedido do usuário vence: se ele pede neblina, brilho dourado ou fundo escuro, isso deixa de ser proibido.
- fundo preto ou azul-marinho com elementos pequenos flutuando no meio
- brilho, neon, lens flare, orbes e partículas decorativas sem motivo
- degradês roxos ou azuis, mesh gradient, cartões de vidro
- tudo centralizado; tudo entrando com fade ao mesmo tempo
- texto que se mexe enquanto é lido
- texto ou logo gerado por IA dentro de imagens e clipes
- três cartões lado a lado, grade de KPIs, título sobre print escurecido

## Checklist do revisor

O revisor aplica `references/checklist-revisor.md`, com as mesmas regras desta skill em números (largura de texto, tempo de leitura, área segura, cobertura dos clipes, fontes de som e proibidos). Não precisa ler esse arquivo para escrever o plano.

## Alterações em vídeo existente

- `node C:/Users/matheus.pires/.kiro/video-workflow/tools/plan.mjs revise <id> --reason "<pedido>"` cria a nova versão e guarda a anterior em `history/`. `--minor` para mudanças só de texto, cor, fonte, tempo ou ordem.
- Altere só os campos que o pedido muda e mantenha os ids. Mídia gerada com os mesmos parâmetros é reaproveitada sem custo; só o que mudou é gerado de novo.
- Ao mudar a duração de uma cena, refaça os `start_s` seguintes e `output.duration_s`.
