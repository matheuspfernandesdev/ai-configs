# Criação de vídeo com IA no Kiro

Você descreve o vídeo e recebe o MP4. O agente `video-director`:
1. abre a sala de roteiristas (skill `video-writers-room`): pergunta, uma por vez, só o que o pedido não respondeu e muda o vídeo, explica o efeito de cada opção em quem assiste, marca a recomendada e mostra o que sai sem IA e de graça;
2. monta a conta do vídeo (clipes, música, voz, imagens, a margem da ferramenta e as refações), pergunta quanto você topa gastar e mostra quatro faixas de preço por segundo para os clipes (cerca de 1, 2, 3 e 4 centavos ou mais), com o que esperar do resultado em cada uma; o orçamento e a faixa são escolhas suas;
3. fecha com a bíblia do vídeo, um resumo de todas as decisões e do custo, e espera o seu ok;
4. pesquisa na internet o material que o pedido cita (logo, site, Instagram, fontes, música e imagens de bancos livres);
5. faz em código, de graça, tudo o que não precisa de IA (textos, cartelas, logo, transições, legendas, câmera, cor, gráficos, som) e gera por IA no OpenRouter só o resto (clipes, imagens, voz, música e efeitos);
6. escreve o plano, confere o custo com os preços do dia e manda o subagente `video-plan-reviewer` revisar;
7. aprova sozinho se couber no orçamento que você escolheu (até US$ 1,50 por vídeo);
8. passa a produção ao subagente `video-producer`, que gera a mídia, monta no HyperFrames, renderiza, confere um quadro de cada cena e faz a versão vertical, se pedida.

Na entrevista, responda com a letra da opção, **R** para a recomendada ou **siga** para ele decidir o resto; o orçamento e a faixa de preço ele pergunta mesmo assim. Para pular a entrevista e a bíblia, escreva "sem perguntas" no pedido. As decisões ficam em `videos/<id>/BRIEFING.md`, e as que ficaram com a recomendação aparecem na entrega. Depois do seu ok na bíblia ele segue sozinho até o MP4; se quiser ver o plano antes de gastar, escolha essa opção na bíblia.

## Como usar

Instalado de forma global: os agentes, as skills e as ferramentas valem em qualquer pasta.

1. Abra o Kiro na pasta onde o vídeo deve ficar (o workspace). Os agentes `video-director`, `video-plan-reviewer` e `video-producer` aparecem em todas as pastas.
2. Rode `kiro-cli chat --agent video-director`. Numa sessão já aberta, use `/agent swap` e escolha `video-director`.
3. Descreva o vídeo e responda às perguntas da sala de roteiristas (ou escreva **siga**).

Os comandos deste README rodam a partir de `C:\Users\matheus.pires\.kiro\video-workflow` (a pasta das ferramentas).

O resultado fica em `videos/<id>/renders/vNNN.mp4` dentro da pasta aberta no Kiro (e `vNNN-9x16.mp4` para a versão vertical). Um teaser de 30 a 40 s com clipes de IA leva de 20 a 30 minutos: a geração dos clipes leva alguns minutos e o render, cerca de 30 s por segundo de vídeo com clipe.

## Chave do OpenRouter

Sem a chave, o vídeo só usa animação por código e narração local. Para liberar vídeo, imagem, voz e música por IA:

1. Crie uma chave em https://openrouter.ai/settings/keys, de preferência só para este fluxo e com limite de crédito.
2. Num PowerShell, rode o comando abaixo e cole a chave quando aparecer `Chave OpenRouter:` (ela não aparece na tela):

```powershell
$k = Read-Host 'Chave OpenRouter' -AsSecureString; [Environment]::SetEnvironmentVariable('OPENROUTER_VIDEO_API_KEY', [Net.NetworkCredential]::new('', $k).Password, 'User')
```

Não precisa reiniciar nada: as ferramentas leem a chave salva no Windows. Para conferir sem mostrar o valor: `node tools/generate.mjs key` (mostra também o crédito restante).

Os agentes não leem a chave. Só `tools/generate.mjs` usa a chave, e só para os servidores do OpenRouter. O hook `guard-paid-apis` bloqueia qualquer comando que tente ler a chave ou chamar a API do OpenRouter ou da HeyGen por fora.

## Custos e limites

Preços de referência, consultados ao vivo a cada vídeo (`node tools/generate.mjs models --type video`):

| Item | Modelo padrão | Custo |
|---|---|---|
| Clipe de vídeo 720p | `google/veo-3.1-lite` | US$ 0,03 por segundo |
| Imagem | `black-forest-labs/flux-3-image-klein` | cerca de US$ 0,01 |
| Narração pt-BR | `microsoft/mai-voice-2.1-flash` | US$ 0,015 por 1.000 caracteres |
| Música | `google/lyria-3-pro-preview` | US$ 0,08 por música |
| Efeito sonoro | `bytedance-seed/seed-audio-1-0` | US$ 0,0025 por segundo |

Um teaser de 30 s com 5 clipes de 5 s, música e efeitos fica perto de US$ 0,90.

Os limites ficam em `config/video-workflow.json` e são aplicados pelas ferramentas, não pelos prompts:

| Limite | Valor |
|---|---|
| Teto por versão do plano | US$ 1,50 (`budget.max_cap_usd`) |
| Margem sobre a estimativa | 10% |
| Tentativas por clipe, imagem ou áudio | 3 |
| Rodadas de revisão por versão | 2 |
| Execuções do produtor por versão | 2 |
| Renders por versão | 4 |

O `generate.mjs` recusa qualquer geração que passe do teto, salva o id de cada job antes de esperar o resultado (uma execução interrompida retoma sem pagar de novo) e registra o custo real de cada chamada em `videos/<id>/generations.json`. O teto de cada vídeo é o orçamento que você escolhe na entrevista, até o teto por versão da tabela. Para um teto por versão maior (`max_cap_usd` e `default_cap_usd`) ou para desligar a aprovação automática (`"approval": "user"`), edite `config/video-workflow.json`.

## Alterações depois da entrega

Peça ao diretor, por exemplo: "no vídeo narnia-teaser, troque a data da cartela e deixe a cena 3 mais curta". Ele cria uma nova versão do plano, guarda a anterior em `videos/<id>/history/` e registra a mudança em `CHANGELOG.md`. Só é gerado de novo o que mudou; o resto é reaproveitado sem custo. Se o pedido abrir uma escolha criativa ("deixa mais alegre", "troca a música"), ele faz até 3 perguntas antes.

## Estrutura

Pasta global, `C:\Users\matheus.pires\.kiro\video-workflow`:

```
prompts/               instruções de cada agente e hyperframes-essencial.md (o resumo da HyperFrames que o produtor lê)
config/                video-workflow.json (teto, limites, modelos padrão, versão do HyperFrames)
templates/             plan.example.json (código e narração) e plan.example-ai.json (clipes, música, 9:16)
tools/plan.mjs         cria, junta material (arquivo ou link), valida, revisa, aprova e versiona o plano
tools/generate.mjs     gera vídeo, imagem, voz, música e efeitos no OpenRouter, com teto e retomada
tools/hf.mjs           roda o HyperFrames localmente; sintetiza efeitos graves; confere cada render e faz a versão vertical
tools/doctor.mjs       verifica o ambiente
tools/setup-tts.mjs    instala a narração local grátis (Kokoro), usada quando não há chave
tools/hooks/           guard-paid-apis, usado pelos três agentes
backup/                cópias dos prompts, skills e agentes antes de cada ajuste
.cache/                catálogo de modelos do OpenRouter
```

Fora dela:

```
~/.kiro/agents/        video-director, video-plan-reviewer, video-producer (JSON)
~/.kiro/skills/        video-planning (regras do plano), video-writers-room (entrevista antes do plano) e as skills oficiais do HyperFrames
<workspace>/videos/<id>/
  BRIEFING.md          decisões da sala de roteiristas
  plan.json            o plano (fonte da verdade)
  PLAN.md              resumo do plano com o custo por cena
  estimate.json        custo estimado com os preços do dia
  generations.json     cada geração paga, com job, seed e custo real
  state.json           situação, aprovação e limites
  CHANGELOG.md         histórico de versões
  history/             versões anteriores do plano
  assets/user/         material encontrado ou enviado
  assets/gen/          mídia gerada por IA (e attempts/ com todas as tentativas)
  composition/         projeto HyperFrames
  renders/             vNNN.mp4, versões derivadas e um quadro de cada cena
```

## Requisitos

Node.js 22.19+ e FFmpeg 6+. A narração local (Kokoro) precisa de Python 3.10 a 3.13 e fica num Python isolado em `%LOCALAPPDATA%\kiro-video-workflow\venv-tts`, porque o eSpeak NG não abre arquivos em caminhos com acento. `node tools/doctor.mjs` confere tudo e mostra o comando de correção.

## Testes das ferramentas

```powershell
node tools/test/validate.test.mjs
node tools/test/generate.test.mjs
node tools/hooks/guard-paid-apis.test.mjs
```

O teste de geração usa um servidor falso local: não gasta crédito nem acessa a internet.
