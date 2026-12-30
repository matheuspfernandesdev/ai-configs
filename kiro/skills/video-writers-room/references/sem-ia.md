# Sem IA: o que sai de graça

Base da pergunta I0 e de toda opção que tem custo. Use para mostrar ao usuário o que dá para fazer sem gerar imagem, voz ou música, e para escrever o plano com os modos grátis (`code` e `user_asset`).

É o mesmo princípio da skill /brag ([latent-spaces/brag](https://github.com/latent-spaces/brag)): ela lê o código do projeto, sem URL nem capturas de tela, escreve o roteiro e monta na HyperFrames um vídeo de lançamento de 15 a 25 s com música, movimento e efeitos. Aqui o vídeo também pode nascer só do código e do material real.

## O que nunca precisa de IA

Mesmo num vídeo com clipes gerados, estas partes saem em código ou com ferramentas locais, sem custo, nítidas e fáceis de alterar:

- **Texto:** títulos, cartelas, frases sobre a imagem, datas, contagem regressiva, créditos e chamada final. Texto desenhado por IA sai torto, por isso entra sempre em código.
- **Marca:** logo animado (máscara, brilho, revelação), assinatura no fim, identificação de nome e cargo na base da tela (lower third).
- **Legendas:** sincronizadas com a narração por transcrição local (`transcribe`), em vários estilos prontos.
- **Transições:** corte seco, fusão, fade, zoom, giro, glitch, divisão cromática, cortina; o registry da HyperFrames tem prontas, como `cinematic-zoom`, `chromatic-radial-split` e `beat-freeze-cut`.
- **Câmera sobre qualquer imagem:** aproximação, panorâmica, parallax (camadas que se movem em velocidades diferentes), tremor e zoom brusco (`camera-shake`).
- **Acabamento:** grão, vinheta, LUT (teal & orange, bleach bypass, film fade), correção de cor e aberração cromática com `media-treatment`; recorte do fundo de uma foto com `remove-background`, local.
- **Gráficos e dados:** barras, linhas, corrida de barras, contadores, mapas e infográficos.
- **Produto e interface:** telas de app e site recriadas em HTML, celular e navegador na tela, cursor que clica, conversa de chat, antes e depois (`browser-device-stage`, `agent-cursor`, `ai-chat-reveal`, `before-after-wipe`).
- **Fundos e formas:** gradientes vivos, aurora, formas orgânicas, ícones, texturas, partículas desenhadas, efeito ASCII, 3D e shaders em código.
- **Versão vertical:** o 9:16 sai do 16:9 com fundo desfocado ou recorte.
- **Som:** efeitos da biblioteca embutida, graves e subidas sintetizados com FFmpeg, música que abaixa sob a voz, mixagem, volume final e corte na batida (`beats`).
- **Voz:** narração local com Kokoro, grátis (voz pt-BR `pf_dora`; as vozes em português começam com "p"), um pouco menos natural que a voz gerada; ou a voz do usuário, de um arquivo.

## Vídeos inteiros sem IA

A HyperFrames tem guias para lançamento, explicativo, dados, clipe musical, vertical, personagem e 3D. Ficam bons só com código e material real:

| Tipo | Como fica |
|---|---|
| Lançamento de produto ou app (o jeito da /brag) | telas recriadas, cursor, tipografia forte, música e efeitos |
| Explicativo | tipografia animada, ícones, diagramas e narração local |
| Dados e resultados | gráficos animados, contadores, mapas |
| Convite, save the date ou festa | tipografia, formas, fotos e confete desenhado |
| Homenagem ou retrospectiva | fotos do cliente com movimento lento, transições suaves e música livre |
| Teaser tipográfico | cartelas, ritmo, silêncio e som forte |
| Vitrine com imagens de banco | fotos e vídeos de banco livre com cor e grão unificados |

O que não dá sem IA: mostrar o que não existe e não está em banco livre, como um leão que canta, uma cidade inventada ou uma cena com um personagem específico. Banco livre costuma ter algo parecido, mas genérico.

## Material real grátis

### Do cliente
Logo, fotos, vídeos, site e redes. `hf.mjs <id> capture <url>` salva logos, ícones, imagens, cores e fontes de uma página.

### Bancos de imagem e vídeo
- **Pexels** e **Pixabay**: uso comercial grátis, sem crédito obrigatório ([Pexels](https://help.pexels.com/hc/en-us/articles/360042295174-What-is-the-license-of-the-photos-and-videos-on-Pexels), [Pixabay](https://pixabay.com/service/faq/)). Marcas, logos e pessoas reconhecíveis têm restrições. As páginas bloqueiam leitura automática: servem quando o próprio usuário baixa e manda o arquivo, na resposta de R1 ou S2. Para buscar sozinho, use o Openverse.
- **Wikimedia Commons** e **NASA**: muitas imagens e vídeos em domínio público ou com licença aberta. Confira a licença de cada arquivo; não use o logo da NASA.
- **Openverse**: busca centenas de milhões de imagens e áudios de licença aberta e devolve o link do arquivo, o autor e a licença. Leia a API com a ferramenta de leitura de página (responde em JSON):
  - imagens: `https://api.openverse.org/v1/images/?q=<termos em inglês>&license_type=commercial,modification`
  - áudio: `https://api.openverse.org/v1/audio/?q=<termos em inglês>&license_type=commercial,modification`
  - Cada resultado traz `url` (o arquivo), `foreign_landing_url` (a página original, para o usuário ver ou ouvir), `license` e `creator`. O Openverse não confere as licenças: confira na página original ([Openverse](https://openverse.org/about)).

### Música
- **Musopen**: gravações de música clássica sem direitos autorais ([Musopen](https://musopen.org/)). Combina com épico, solene e emoção. Se o download pedir conta, procure pelo Openverse.
- **Openverse áudio**: faixas do Freesound, Jamendo e ccMixter, com o filtro de uso comercial e modificação. O `url` do resultado é o arquivo para `plan.mjs asset --url`.
- **Pixabay Music**: grátis para uso comercial, quando o usuário baixa e manda.
- Licenças:
  - Prefira domínio público e CC0, que não pedem nada.
  - CC BY pede crédito: nome do autor e da faixa na cartela final ou na legenda do post.
  - NC (não comercial) não serve para anúncio nem para cliente.
  - ND (sem derivações) não serve para vídeo: na licença CC 4.0, sincronizar música com imagem conta como adaptação ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en)).
  - Música famosa tem direitos autorais e costuma ser silenciada ou bloqueada pelas plataformas, a menos que o usuário tenha os direitos.
- Mostre ao usuário 2 ou 3 faixas com título, duração, licença e o link para ouvir, e deixe ele escolher (uma pergunta).

### Efeitos sonoros
- Biblioteca embutida (`source: "bundled"`): chime, click, click-soft, error, glitch-1, glitch-2, glitch-3, impact-bass-1, impact-bass-2, key-press, notification, ping, pop, riser, sparkle, typing, whoosh, whoosh-short, whoosh-cinematic.
- Sintetizados com FFmpeg (`source: "synth"`): `sub_drop`, `sub_hit`, `noise_riser` e `silence`.
- Freesound, pelo Openverse áudio: CC0 ou CC BY com crédito.

## FFmpeg no fluxo

O diretor usa `ffmpeg` e `ffprobe` para preparar material antes de registrar: recortar ou converter uma música, cortar o trecho certo de um vídeo de banco, medir duração e volume. Na produção, o FFmpeg sintetiza os efeitos graves (`hf.mjs synth`) e renderiza a composição da HyperFrames.

## Como entra no plano

- Cena em código: `mode: "code"`.
- Foto, vídeo ou captura, do cliente ou de banco livre: baixe com `node C:/Users/matheus.pires/.kiro/video-workflow/tools/plan.mjs asset <id> --url "<link direto do arquivo>"` (ou `--from "<arquivo>"`), registre em `brief.user_assets` com a licença, o autor e o link original em `notes`, e use `mode: "user_asset"` com o id em `scenes[].assets`.
- Música livre ou do usuário: registre o arquivo do mesmo jeito (recorte antes com `ffmpeg`, se precisar) e use `audio.music: {"enabled": true, "source": "user", "file": "assets/user/<arquivo>", "gain_db": -12, "duck_under_voice": false}`.
- Voz grátis: `audio.narration: {"enabled": true, "source": "kokoro", "voice": "pf_dora"}`. A primeira vez pede a instalação local (`setup-tts.mjs`); o `doctor.mjs` mostra se falta.
- Efeitos grátis: `scenes[].sfx` com `source: "bundled"` ou `"synth"`.
- Crédito obrigatório: o texto em `on_screen_text` da cartela final e uma linha em `notes_for_producer`.
- Na bíblia do vídeo, liste o que sai grátis e o que sai com IA, com o custo.
