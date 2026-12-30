# Referências reais: achar, capturar, filtrar e mostrar

Referência ruim estraga a página inteira. Por isso nenhuma referência chega ao usuário sem você ter aberto o print e aprovado. Leve uns 5 minutos nesta etapa e avise o usuário antes: "Vou procurar e fotografar alguns sites, leva uns minutos."

A ferramenta de captura é `node "$env:USERPROFILE\.kiro\landingpage-workflow\tools\check.mjs"`, abaixo chamada de `check.mjs`. Ela usa o Chrome ou o Edge instalado, sem MCP.

## 1. De onde vêm os candidatos

Galerias com curadoria ou prêmio são o filtro de qualidade. Sites do mesmo ramo do cliente servem para conteúdo e estrutura (o que uma escola de dança precisa dizer), quase nunca para o visual: a maioria é feita sem designer.

| Fonte | Como usar | Situação em 15/12/2026 |
|---|---|---|
| Awwwards (Site of the Day, Honorable Mention, Developer Award) | `web_search` com `awwwards site of the day <tema em inglês>` e `awwwards inspiration_search <tema>`. O resultado traz o nome do site, o prêmio e a data; depois busque o endereço do próprio site. | O site e o MCP do Awwwards respondem HTTP 403 a acessos automáticos; a busca na web funciona. |
| One Page Love | `web_search` com `site:onepagelove.com <tema>`. | Abre, mas esconde o link do site: pegue o nome e busque o endereço. |
| Godly | `web_search` com `godly website <tema>`. | Abre, mas a lista é montada por JavaScript. |
| Minimal Gallery, Curated Design, httpster, Landingfolio, SaaS Landing Page | `web_search` com o nome da galeria e o tema. | Abrem. Landingfolio e SaaS Landing Page só servem para software. |
| Bloqueados | Land-book e Lapa Ninja (403), SiteInspire (429), CSS Design Awards (502). | Não use. |

Monte 2 ou 3 buscas a partir do briefing, em inglês, que é a língua das galerias:
- a sensação e o tipo de página ("warm minimal restaurant website", "bold energetic dance studio website");
- o elemento que define a página, quando houver ("three.js product hero", "webgl landing page scroll", "editorial typography landing page");
- o ramo, para estrutura ("dance school website").

Prefira sites premiados nos últimos 24 meses. Junte 8 candidatos de pelo menos 2 fontes diferentes.

## 2. Capturar

Um comando por candidato, cada um na sua pasta:

```powershell
node "$env:USERPROFILE\.kiro\landingpage-workflow\tools\check.mjs" "https://<site>" --out "<projeto>\_ref\<nome-curto>" --viewports "1440x900:2,390x844:1" --shots-only
```

Leva de 15 a 45 s por site. Site que falhar, travar ou passar de 90 s sai da lista.

## 3. Filtrar (abra todos os prints)

Abra cada PNG com a ferramenta de leitura de arquivo. Print não aberto é print não avaliado. Descarte o candidato quando:

- a tela vier vazia, quebrada, coberta por preloader, aviso de cookies ou pop-up;
- a primeira dobra não disser o que o site é;
- tiver cara de template ou os padrões de IA de `efeitos.md` ("Padrões de página feita por IA");
- texto pequeno demais, contraste fraco ou celular quebrado;
- a sensação for oposta à escolhida em P3;
- repetir a mesma ideia de outro candidato.

Fique com 4 que sejam bons e diferentes entre si: quatro caminhos para a mesma página, não quatro versões do mesmo site. Se sobrarem menos de 3, faça mais uma rodada de busca com outro termo. Mais de 2 rodadas não: siga com os que tiver.

## 4. Mostrar ao usuário

Escreva `<projeto>\_ref\referencias.html`, um quadro com os prints lado a lado:

```html
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Referências · {projeto}</title>
<style>
  body { margin: 0; padding: 32px; font: 16px/1.5 system-ui, sans-serif; background: #f2f2f0; color: #1d1d1b; }
  h1 { font-size: 22px; margin: 0 0 24px; }
  .ref { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 1fr); gap: 16px; margin: 0 0 48px; }
  .ref img { width: 100%; height: auto; display: block; border: 1px solid #d6d6d2; }
  .ref h2 { grid-column: 1 / -1; font-size: 18px; margin: 0; }
  .ref p { grid-column: 1 / -1; margin: 0; max-width: 70ch; }
</style>
</head>
<body>
<h1>Referências para {projeto}</h1>
<section class="ref">
  <h2>A) {nome} · <a href="{url}">{url}</a></h2>
  <img src="{pasta}/1440x900-dobra-00.png" alt="{nome}, computador">
  <img src="{pasta}/390x844-dobra-00.png" alt="{nome}, celular">
  <p>{o que esse site traria para esta página, em uma frase}</p>
</section>
<!-- repita para B, C e D -->
</body>
</html>
```

Abra o quadro para o usuário com `Start-Process "<projeto>\_ref\referencias.html"` e faça a pergunta V1b, com o caminho do arquivo na mensagem, para o caso de a janela não abrir.

Na V1b, cada opção diz o que o site traria para esta página em termos concretos: "topo com uma foto que ocupa a tela toda e só o nome por cima", "letras pesadas e uma única cor forte", "muito espaço em branco e fotos pequenas e precisas". Nunca "moderno" ou "clean" sem dizer o que se vê.

## 5. Sites que o usuário mandou

Capture e abra do mesmo jeito. Se um site tiver um ponto fraco (celular quebrado, texto ilegível), diga com gentileza e proponha tirar só a parte forte dele. Na V1b, confirme o que tirar de cada um.

## 6. Registrar

Para cada site escolhido, no `BRIEFING.md`, seção "Referências":
- link e pasta dos prints;
- o que tirar: estrutura, ritmo entre seções, tipografia, paleta, tratamento de foto, movimento (só o que se aplica);
- o que não copiar: textos, imagens, logo, código e o efeito assinatura do site (a ideia visual que faz alguém reconhecer o site de longe).

Referência é inspiração. A página final não pode ser confundida com nenhuma delas.
