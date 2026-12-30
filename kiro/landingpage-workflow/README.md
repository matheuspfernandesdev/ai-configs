# Landing page no Kiro (landingpage-maker-2.0)

Você descreve a landing page e recebe o projeto pronto para a Vercel. O agente `landingpage-maker-2.0`:

1. entrevista você (skill `landingpage-grilling`): uma pergunta por vez, só o que o pedido não respondeu, sempre com a opção recomendada e o efeito de cada escolha em quem visita a página;
2. mostra referências reais com print lado a lado, para você escolher o estilo vendo sites de verdade;
3. fecha com a bíblia da página (o resumo de todas as decisões) e só constrói depois do seu ok;
4. define a direção visual em `DESIGN.md` (skill `frontend-design`, da Anthropic) e revisa o plano contra os padrões de página feita por IA;
5. constrói a página com o movimento da `emil-design-eng` e o piso de qualidade da `impeccable`; com 3D, usa as skills `threejs-*` (three.js r186);
6. tira prints em 4 tamanhos de tela, analisa, corrige e repete (até 3 rodadas);
7. revisa o código pelo detector da `impeccable` e pelas Web Interface Guidelines (`web-design-guidelines`, da Vercel);
8. entrega com o comando para testar e os passos para publicar.

## Como usar

1. Abra o Kiro na pasta onde o projeto deve ficar.
2. Rode `kiro-cli chat --agent landingpage-maker-2.0`. Numa sessão aberta, use `/agent swap` e escolha `landingpage-maker-2.0`.
3. Descreva a página e mande o que tiver (pasta com textos, logo, fotos, links).
4. Responda às perguntas com a letra, **R** para a recomendada, **siga** para ele decidir o resto, **volta** para refazer a anterior. Para pular a entrevista, escreva "sem perguntas" no pedido.

Na bíblia, **B** constrói só a primeira dobra e mostra os prints antes de fazer o resto.

## Por que estas skills

| Skill | Papel |
|---|---|
| `landingpage-grilling` | a entrevista (feita para este fluxo) |
| `frontend-design` | a direção visual; a skill de design mais instalada, e a que mais tirou o agente do visual padrão no teste lado a lado da Paralect |
| `emil-design-eng` | movimento e estados de toque |
| `impeccable` | só a camada de qualidade: `craft-floor.md`, `font-fetch` e o detector `detect` |
| `web-design-guidelines` | revisão final do código |
| `threejs-*` (CloudAI-X) | 3D, só quando a entrevista decide por 3D |

Saíram do fluxo: `design-taste-frontend` (trazia referências fracas e um kit pesado que disputava o visual com as outras skills) e `oil-ui` (outra skill que também define o visual). O MCP do Awwwards saiu porque o Awwwards bloqueia acesso automático (HTTP 403); a busca de referências usa a busca na web. O MCP do Playwright foi trocado pelo `tools/check.mjs`.

## tools/check.mjs

Prints por dobra e checagem objetiva (rolagem lateral, imagens, toque, texto cortado, títulos, fontes, head, erros de console e rede). Usa o Chrome ou o Edge instalado, sem dependências.

```powershell
node "$env:USERPROFILE\.kiro\landingpage-workflow\tools\check.mjs" --help
```

```powershell
node "$env:USERPROFILE\.kiro\landingpage-workflow\tools\check.mjs" "C:\caminho\do\projeto" --out "C:\caminho\do\projeto\shots\r1" --reduced-motion
```

## Estrutura

```
~/.kiro/agents/landingpage-maker-2.0.json        o agente
~/.kiro/landingpage-workflow/prompts/            o prompt do agente
~/.kiro/landingpage-workflow/tools/check.mjs     prints e checagem
~/.kiro/skills/landingpage-grilling/             a entrevista
  references/perguntas.md                        banco de perguntas e padrões por tipo de negócio
  references/efeitos.md                          o efeito de cada escolha, com as fontes
  references/referencias.md                      como achar, capturar e mostrar referências
```

No projeto: `BRIEFING.md` (as decisões), `DESIGN.md` (a direção), `CREDITOS.md` (imagens), `_ref/` (referências), `shots/` (prints e `_achados.md`), `_briefing/` (material bruto).

## Requisitos

Node.js 22 ou mais novo, Google Chrome ou Microsoft Edge e FFmpeg (para converter imagens em WebP).

## Atualizar as skills

```powershell
npx -y skills@latest update -g -y
```
