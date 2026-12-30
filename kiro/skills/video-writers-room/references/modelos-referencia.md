# Preços e notas de referência

Use só se `generate.mjs models` ou o site do placar não responderem, e diga a data na pergunta. Como ler as notas e montar as faixas: `modelos.md`.

## Tabela de referência (15/12/2026)

Preços de `generate.mjs models --type video`, sem áudio, e notas do placar com áudio da Artificial Analysis, os dois em 15/12/2026. Use só se o site não abrir, e diga a data.

| id no OpenRouter | US$/s em 480p | US$/s em 720p ou 768p | Durações | Nome no placar | Texto para vídeo | Imagem para vídeo | Observações |
|---|---|---|---|---|---|---|---|
| `tbc/mischief-1` | 0,005 | 0,01 | 3 ou 5 s | sem nota | | | exige imagem; só 16:9 |
| `heygen/heygen-video-1` | 0,02 | 0,035 (768p) | 5 a 30 s | HeyGen Video 1 | 1146 | 1127 | sempre gera áudio: `generate_audio: true`, e o clipe entra mudo |
| `x-ai/grok-imagine-video-1.5-lite` | 0,02 | 0,03 | 1 a 15 s | Grok Imagine Video 1.5 Lite | 987 | 991 | |
| `google/veo-3.1-lite` | | 0,03 | 4, 6 ou 8 s | Veo 3.1 Lite | 949 | 932 | padrão atual do fluxo |
| `google/gemini-omni-1.2-flash` | (360p: 0,023) | 0,0695 | 3 a 15 s | Gemini Omni Flash 1.2 | 1148 | 1083 | |
| `google/gemini-omni-1.1-flash` | (360p: 0,023) | 0,0695 | 3 a 10 s | Gemini Omni Flash 1.1 | 1120 | 1043 | |
| `minimax/hailuo-3-max` | 0,05 | 0,08 (768p) | 5 a 15 s | MiniMax H3 (768p) ou H3 Max | 1148 a 1161 | 1115 a 1133 | nota aproximada; sem seed |
| `alibaba/happywan` | 0,05 | 0,10 | 2 a 45 s | HappyWan | 1197 | 1186 | topo do placar |
| `alibaba/wan-3.0` | 0,05 | 0,10 | 2 a 30 s | Wan 3.0 | 1169 | 1107 | |
| `google/veo-3.1-fast` | | 0,08 | 4, 6 ou 8 s | Veo 3.1 Fast | 950 | 928 | |
| `x-ai/grok-imagine-video` | 0,05 | 0,07 | 1 a 15 s | sem nota | | | |
| `alibaba/happyhorse-1.1` | | 0,0988 | 3 a 15 s | HappyHorse-1.1 | 1044 | 1034 | |
| `alibaba/happyhorse-1.0` | | 0,0988 | 3 a 15 s | HappyHorse-1.0 | 1029 | 1012 | |
| `black-forest-labs/flux-3-1-video` | | 0,12 | 5 a 20 s | FLUX 3.1 (Quality) | 1095 | 1063 | nota aproximada; sem seed |
| `runway/gen-4.5` | | 0,12 | 2 a 10 s | fora do placar com áudio | | | |
| `x-ai/grok-imagine-video-1.5` | 0,08 | 0,14 | 1 a 15 s | Grok Imagine Video 1.5 | 1048 | 1042 | |
| `alibaba/happywan-prime`, `alibaba/wan-3.0-prime` | 0,068 | 0,14 | 2 a 45 s; 2 a 30 s | sem nota própria | | | |
| `black-forest-labs/flux-3-video` | | 0,15 | 5 a 20 s | FLUX 3 | 1135 | 1068 | sem seed |
| `minimax/hailuo-3` | | 0,13 (2K) | 5 a 15 s | sem nota própria | | | sem seed |
| `minimax/hailuo-2.3` | | 0,0817 (1080p) | 6 ou 10 s | sem nota | | | |
| `google/veo-3.1` | | 0,20 | 4, 6 ou 8 s | Veo 3.1 | 962 | 950 | caro para a nota |

Faixas com esses números:
- **1:** `tbc/mischief-1` em 720p. Único da faixa.
- **2:** `heygen/heygen-video-1` em 480p. Outro: `x-ai/grok-imagine-video-1.5-lite` em 480p.
- **3:** `heygen/heygen-video-1` em 768p. Outros: `x-ai/grok-imagine-video-1.5-lite` e `google/veo-3.1-lite` em 720p.
- **4:** `alibaba/happywan` em 720p. O Gemini Omni Flash 1.2 custa o dobro do HeyGen e empata com ele.

Exemplo: teaser de 30 s com 5 clipes de 5 s e música gerada de US$ 0,08. Valores com a margem de 10%.

| Faixa | Só gerar | + refazer a cena-herói | + refazer 2 clipes |
|---|---|---|---|
| 1) `tbc/mischief-1` 720p, com 5 imagens iniciais | US$ 0,41 | US$ 0,46 | US$ 0,52 |
| 2) `heygen-video-1` 480p | US$ 0,64 | US$ 0,75 | US$ 0,86 |
| 3) `heygen-video-1` 768p | US$ 1,05 | US$ 1,24 | US$ 1,44 |
| 4) `happywan` 720p | US$ 2,84 | US$ 3,39 | US$ 3,94 |

- Opções de orçamento: US$ 0,50 (faixa 1 com a refação da cena-herói), US$ 0,75 (faixa 2 com a refação da cena-herói), US$ 1,25 (faixa 3 com a refação da cena-herói) e US$ 1,50, o limite atual (faixa 3 com 2 refações).
- O que esperar:
  - **1)** Sem nota: anima fotos ou imagens paradas com movimento curto; trate como teste. Com fotos reais no lugar das imagens geradas, fica mais barato.
  - **2)** Movimento e física de modelo de ponta (nota 1146), mas a imagem em 480p fica mole no 1080p.
  - **3)** O mesmo movimento, com imagem nítida para celular e YouTube; preferido em cerca de 76% das comparações contra o Veo 3.1 Lite.
  - **4)** O topo do placar: ganha da faixa 3 em cerca de 57% das comparações e do Veo 3.1 Lite em cerca de 81%. Passa do limite de US$ 1,50 em qualquer coluna. Saídas dentro do limite, as duas sem sobra para refazer: HappyWan em 480p (US$ 1,46, com a imagem mole) ou HappyWan só na cena-herói e a faixa 3 no resto (US$ 1,41).
