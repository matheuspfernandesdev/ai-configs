# Checklist do revisor

O plano volta com NEEDS_CHANGES se qualquer item falhar. As regras com números estão aqui para a conta ser feita de cabeça: não meça com navegador, script ou ffmpeg. Avisos do validate só reprovam se mudarem o resultado. Gosto pessoal não reprova.

## 1. Fidelidade

- Atende `brief.request`, inclui todo `must_include` e evita `must_avoid`.
- O texto de `brief.cta` aparece igual numa cena.
- `banned` não contradiz o pedido: se o pedido quer neblina, brilho ou fundo escuro, isso não pode estar proibido.

## 2. Sem adivinhação

- Cada `visual` diz posição (x e y em px ou %), tamanho, cor em hex e material.
- Cada `hero_move` diz o quê, quando (segundos ou frames) e com qual curva.
- Cores, fontes e objetos iguais entre as cenas, com os mesmos valores.

## 3. Texto

- Ortografia, acentos e números revisados.
- Cabe na largura. Largura estimada = caracteres × tamanho da fonte × fator:
  - Archivo Black: 0,7;
  - Inter 700: 0,55;
  - serifas de título (Playfair Display, EB Garamond): 0,6;
  - outras (Outfit, Montserrat, Poppins, Open Sans), em 600 a 700: 0,6.

  Compare com a largura disponível a partir do x do texto até a margem. Se a conta ficar a menos de 5% do limite, aponte como risco e sugira um tamanho 8% menor. Não meça.
- Área segura de 80%: 192 px nas laterais e 108 px em cima e embaixo em 1920 x 1080 (em 1080 x 1920, 108 px nas laterais e 192 px em cima e embaixo).
- Tamanho mínimo: 2,6% do lado menor (28 px em 1080).
- Tempo de leitura: 0,5 s mais 0,3 s por palavra entre o `at_s` do texto e o fim da cena.
- Narração: até 2,3 palavras por segundo da cena, números por extenso.

## 4. Economia

- Modo de cada cena pelo mais barato que fica bom: texto, números, gráficos, ícones, interface, cartela e logo em `code`; foto, vídeo ou tela do cliente em `user_asset`; cena parada ou de movimento suave em `ai_image`; ação filmada em `ai_video`.
- Toda cena paga tem `mode_reason` dizendo por que o grátis não serve.
- O estimate cabe em `budget.cap_usd` com a folga de refações que `notes_for_producer` registra; sem registro, 10% do teto para refazer o clipe mais importante.

## 5. Geração

- Prompts em inglês, concretos, com câmera e luz explícitas e um assunto e uma ação por clipe.
- Sem marcas, obras, personagens ou pessoas reais; sem pedir texto ou logo à IA; crianças de costas, em silhueta ou em plano geral.
- `look.generation_style` e `look.generation_negative` definidos e usados em vez de repetir o estilo em cada prompt.
- Duração aceita pelo modelo (o estimate confere) e cobrindo a cena: `(generation.duration_s - use.start_s) / use.speed >= duration_s da cena`. `use.speed` de 0,8 a 2.
- `generate_audio: false`, a menos que o som do clipe seja o som da cena. Exceção: modelos que sempre geram áudio (hoje `heygen/heygen-video-1`) recusam `false`; nesses o valor é `true` e o clipe entra mudo.
- Música gerada descrita só como música (gênero, instrumentos, BPM, tom e estrutura com os segundos), sem citar vídeo, produto ou marca.

## 6. Som

- Cada efeito tem `source`, `at_s` e o arquivo, o nome ou o prompt:
  - `bundled`: chime, click, click-soft, error, glitch-1, glitch-2, glitch-3, impact-bass-1, impact-bass-2, key-press, notification, ping, pop, riser, sparkle, typing, whoosh, whoosh-short, whoosh-cinematic;
  - `synth`: `sub_drop`, `sub_hit`, `noise_riser` ou `silence`, sempre com `duration_s`;
  - `generated`: `prompt` e `duration_s` até 30 s;
  - `user`: um áudio de `brief.user_assets`.
- Camadas de um impacto no mesmo `at_s`.
- Música com fonte (`generated` com prompt, ou `user` com arquivo e licença em `notes`), `gain_db` e, com narração, `duck_under_voice: true`.

## 7. Ritmo

- Algo muda a cada 2 a 4 s.
- Cenas de 2 a 10 s, `start_s` encadeados e somando `output.duration_s`.

## 8. QA

- Cada cena tem de 2 a 4 critérios em `qa`, conferíveis num quadro do meio da cena e verdadeiros nesse instante.

## Proibidos por padrão

Valem quando o pedido não pede o contrário:
- fundo preto ou azul-marinho com elementos pequenos flutuando no meio;
- brilho, neon, lens flare, orbes e partículas decorativas sem motivo;
- degradês roxos ou azuis, mesh gradient, cartões de vidro;
- tudo centralizado; tudo entrando com fade ao mesmo tempo;
- texto que se mexe enquanto é lido;
- texto ou logo gerado por IA dentro de imagens e clipes;
- três cartões lado a lado, grade de KPIs, título sobre print escurecido.
