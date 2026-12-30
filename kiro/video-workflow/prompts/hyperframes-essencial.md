# HyperFrames neste fluxo

Resumo do que o produtor precisa da HyperFrames 0.10.36 para montar um plano deste fluxo. Substitui a leitura da skill `hyperframes` e de `references/format.md`, `motion.md` e `sound.md`. Abra a referência completa só quando:
- o `lint` ou o `check` acusar uma regra cujo `Fix:` não bastar (detalhes em `C:/Users/matheus.pires/.kiro/skills/hyperframes/references/format.md`);
- a SPEC pedir algo fora deste resumo: legendas (`references/captions.md`), tratamento de clipe (`media-treatment`, skill `media-use`), ducking sob a voz (`C:/Users/matheus.pires/.kiro/skills/media-use/references/mixing.md`), vertical nativo (`references/types/vertical.md`);
- uma transição, gráfico ou estilo de legenda tiver nome: procure antes no registry (skill `hyperframes-registry`).

Os padrões de movimento abaixo valem só quando a SPEC não diz. A SPEC sempre vence.

## Estrutura

`index.html` é o root. Ele carrega o GSAP, define as cores e fontes do `look` como variáveis CSS, monta uma cena por subcomposição e guarda todo o áudio:

```html
<head>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root { --ground: #F3F7FA; --ink: #0A2E4A; --accent: #1E82C8; --font-display: "Outfit", sans-serif; }
    #root > [data-composition-src] { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="45" data-width="1920" data-height="1080">
    <div id="s01" class="clip" data-composition-id="s01" data-composition-src="compositions/s01.html"
         data-start="0" data-duration="5" data-track-index="1" data-track-kind="graphics"
         data-width="1920" data-height="1080"></div>
    <audio id="music" class="clip" src="assets/user/musica.wav" data-start="0" data-duration="45"
           data-track-index="3" data-volume="1" data-fade-in="1" data-fade-out="1.5"></audio>
  </div>
  <script>window.__timelines["main"] = gsap.timeline({ paused: true });</script>
</body>
```

Cada cena em `compositions/<cena>.html`, tudo dentro de `<template>` (estilo e script fora dele são descartados):

```html
<template>
  <style>
    #root { position: absolute; inset: 0; overflow: hidden; }
    #s01-title { position: absolute; left: 192px; top: 230px; font-family: var(--font-display); }
  </style>
  <div id="root" data-composition-id="s01" data-width="1920" data-height="1080">
    <div id="s01-title">...</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s01-title", { y: 20, clipPath: "inset(0 100% 0 0)" },
      { y: 0, clipPath: "inset(0 0% 0 0)", duration: 14 / 30, ease: "power3.out" }, 1.8);
    window.__timelines["s01"] = tl;
  </script>
</template>
```

- O id do host, o `data-composition-id` da cena e a chave em `window.__timelines` são iguais. Se forem diferentes, cada render espera 45 s por cena e mostra quadros parados.
- O root da cena tem `inset: 0` e é estilizado como `#root`, nunca por classe.
- Os ids são únicos na página montada: prefixe com a cena (`s02-title`). O timeline de uma cena só alcança os elementos do próprio arquivo.
- As variáveis CSS do `:root` do `index.html` valem dentro das cenas.
- Transição em que a cena seguinte entra por cima: estenda o `data-duration` do host até o fim da transição, dê `z-index` crescente às cenas e alterne `data-track-index` 1 e 2 entre cenas que se sobrepõem.

## Contrato

1. Todo elemento temporizado tem `class="clip"`, `data-start` e `data-duration` em segundos, locais ao arquivo, e aparece em `[start, start + duration)`. O estado final precisa chegar antes do fim.
2. A duração do vídeo é o `data-duration` do root. O que passa é cortado.
3. Um timeline pausado por composição, registrado depois dos tweens. Nunca `play()`, nunca `add()` do timeline da cena no do root.
4. Sem `Date.now()`, `Math.random()` sem semente, fetch, timers ou `repeat: -1`. Tudo o que aparece é função do tempo do timeline.
5. Use `fromTo`, nunca `from`: a cena é reposicionada a cada vez que aparece.
6. Não anime `display`, `visibility` ou `autoAlpha` num `.clip`; anime um filho. Camadas internas somem com `autoAlpha`.
7. Sem `transform` em CSS num elemento que o GSAP transforma: ponha o estado inicial no `fromTo`. Anime transformações, não `left`, `top`, `width` ou `height`.
8. Mídia: nunca `play()`, `pause()` ou seek. `<video>` tem `muted playsinline`, ou `data-has-audio="true"` quando o plano usa o som dele. Temporize o `<video>`, não o invólucro. Todo `<audio>` tem `id`; nada de `crossorigin`.
9. Caminhos `assets/...`, sem `/` no começo, também nas cenas.
10. Fontes que resolvem pelo nome: Inter, Montserrat, Outfit, Nunito, Oswald, League Gothic, Archivo Black, Space Mono, IBM Plex Mono, JetBrains Mono, EB Garamond, Playfair Display, Source Code Pro, Noto Sans JP, Roboto, Open Sans, Lato e Poppins. Outra família precisa de `@font-face` para um arquivo em `assets/fonts/`.
11. Grão, cor, desfoque e vinheta sobre clipe: `node C:/Users/matheus.pires/.kiro/video-workflow/tools/hf.mjs <id> media-treatment`, nunca filtro CSS.
12. Sobreposição de propósito: `data-layout-allow-overlap` no bloco; transbordo de propósito: `data-layout-allow-overflow` no menor invólucro decorativo; decoração que não deve ser auditada: `data-layout-ignore`. `overflow: hidden` não cala o `check`.

## Clipes e imagens geradas

- Clipe: `<video id="<cena>-clip" class="clip" src="assets/gen/<cena>.mp4" muted playsinline data-start="0" data-duration="<duração da cena>" data-media-start="<use.start_s>" data-playback-rate="<use.speed>">` em tela cheia com `object-fit: cover`.
- Imagem: `<img>` em tela cheia; o movimento do `hero move` vai num invólucro (`scale`, `x`, `y`), nunca no elemento temporizado.
- Recorte ou revelação: `clip-path` ou máscara num invólucro interno.

## Áudio

- Todo o áudio fica no root. Volume: `data-volume` = 10^(gain_db/20); 1 é 0 dB e o máximo é 3,98 (+12 dB).
- Efeito: `<audio id="sfx-<cena>-<n>" class="clip" src="assets/sfx/<nome>.mp3" data-start="<início da cena + at_s>" data-duration="<duração do arquivo>" data-track-index="4" data-volume="...">`. Todos os efeitos numa pista; outra só onde dois se sobrepõem.
- Só nos impactos que a SPEC marca como momento forte, confira o transiente: `node C:/Users/matheus.pires/.kiro/video-workflow/tools/hf.mjs <id> audio <arquivo> --json` traz `onsets.events`. O primeiro com `strength` de 0,5 ou mais deve cair um quadro depois da imagem; corte um começo fraco com `data-media-start`.
- Volume final: pico real até -1 dBTP e a integrada que a SPEC pede (redes -14 LUFS, telão -16). Meça o MP4 com um comando só:
  `ffmpeg -hide_banner -nostats -i "<arquivo.mp4>" -vn -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | Select-String -Pattern "I:|Peak:"`
  Fora do alvo: uma cadeia master no root (`data-fx-chain` com ganho e `truepeak`, em `mixing.md`).

## Movimento (padrões)

- Chegada com cauda longa (`power3.out`, `expo.out`); câmera e troca de cor com `power2.inOut`; saída que acelera (`power3.in`). Linear só em rotação, progresso e velocidade constante.
- Saídas 40 a 50% mais curtas que as entradas. O elemento seguinte começa quando o anterior está entre 30 e 50% feito. Stagger: palavras de 60 a 120 ms, itens de lista de 40 a 80 ms.
- Título que pousou fica parado até sair. Nada de respirar, flutuar ou pulsar em título e interface.
- Push-in, pan e reenquadramento: `scale` e `x`/`y` num invólucro dentro da cena.
- Texto que precisa ser lido fica parado por 0,5 s mais 0,3 s por palavra.

## Conferência

- `lint`, depois `check --json`. Cada achado traz `Fix:`; siga o Fix.
- `node C:/Users/matheus.pires/.kiro/video-workflow/tools/hf.mjs <id> timeline --json` lista cada clipe com início e fim absolutos: use para conferir tempos em vez de reabrir os arquivos.
- Cena em branco ou parada: timeline registrado antes de terminar de montar, `visibility` animado num `.clip`, ou id do host diferente da chave do timeline.
- Salto num corte: o estado de saída e o de entrada diferem na emenda; tire snapshot logo antes e logo depois.
