# Orçamento, modelos e custo

Como montar as duas últimas perguntas da entrevista:
- **R3 · Orçamento:** quanto o usuário topa gastar, já contando refações e os outros custos.
- **R4 · Faixa de preço:** em qual das quatro faixas de preço por segundo os clipes são gerados.

O usuário decide as duas, nenhuma tem recomendada, e as duas são feitas mesmo depois de **siga**. Elas só vêm depois que a duração, o que é gerado (I0 e I1), a música, a voz e o momento-herói estão definidos. Antes de R3, lembre que parte do vídeo pode sair sem IA e de graça (`sem-ia.md`): cada cena trocada por código ou material real tira segundos da conta.

## 1. Preço do dia

- `node C:/Users/matheus.pires/.kiro/video-workflow/tools/generate.mjs models --type video` mostra, por modelo, o preço por segundo sem áudio em cada resolução, as durações aceitas, os formatos, se aceita primeiro quadro (`first_frame`), se exige imagem (`needs_image`) e se aceita seed.
- Esse é o preço que o `generate.mjs` cobra. O preço do placar é outro (por minuto, em 1080p) e não serve para custo.
- Imagem, música e voz: `--type image`, `--type music` e `--type speech`.
- `node C:/Users/matheus.pires/.kiro/video-workflow/tools/generate.mjs key` mostra o crédito que resta na chave. Sem chave ou sem crédito, não há item pago e R3 e R4 não são feitas: o vídeo sai sem IA. Se o pedido depende de imagem filmada, o diretor aplica a regra de parada 1.

## 2. Qualidade medida

A Artificial Analysis mantém um placar em que avaliadores escolhem entre dois vídeos feitos a partir do mesmo pedido, sem saber o modelo; os votos viram uma nota Elo. Leia com a ferramenta de leitura de página:
- texto para vídeo: https://artificialanalysis.ai/video/leaderboard/text-to-video
- imagem para vídeo, para clipes que partem de um `first_frame`: https://artificialanalysis.ai/video/leaderboard/image-to-video
- método: https://artificialanalysis.ai/video/methodology

Cada linha traz posição, modelo, nota, intervalo (±), votos, data e preço por minuto. O site também tem placares de vídeo sem áudio (T2V-Silent e I2V-Silent), mais próximos deste fluxo, que gera clipes sem som; se encontrar a página deles, prefira-os, senão use o placar com áudio e diga isso.

Como ler a nota:
- Chance de o modelo melhor ser preferido: P = 1 / (1 + 10^(−diferença/400)). 100 pontos dão cerca de 64%; 200 pontos, 76%. Até 25 pontos é empate técnico.
- A nota vale para 1080p. Em 720p ou 480p o modelo perde nitidez.
- Modelo fora do placar: "sem nota".
- Os nomes do placar não batem um a um com os ids do OpenRouter. Quando a correspondência for incerta, diga "nota aproximada".
- Se o site ou o `generate.mjs models` não responderem, use a tabela de `modelos-referencia.md` e diga a data dela.

## 3. As quatro faixas

| Faixa | Preço por segundo, na resolução usada |
|---|---|
| 1 | até US$ 0,014 (cerca de 1 centavo) |
| 2 | de US$ 0,015 a 0,024 (cerca de 2 centavos) |
| 3 | de US$ 0,025 a 0,039 (cerca de 3 centavos) |
| 4 | US$ 0,04 ou mais |

O mesmo modelo pode aparecer em duas faixas, em resoluções diferentes. Em cada faixa:
1. Considere só resoluções de 480p para cima: 360p ampliado para 1080p não serve.
2. Escolha o modelo de maior nota. Empate (até 25 pontos): a maior resolução; depois, as durações que desperdiçam menos segundos.
3. Cite numa linha outro modelo da mesma faixa, se houver.
4. Faixa vazia hoje: diga isso e mostre o modelo mais próximo.
5. Na faixa 4, escolha o de maior nota entre todos, porque é a faixa da qualidade máxima.

## 4. A conta do vídeo

Monte a conta antes de R3, com o roteiro e as decisões já tomadas:

1. **Clipes:** liste cena, segundos necessários, se é a cena-herói (C3) e se parte de uma imagem. Segundos cobrados de cada clipe: a menor duração aceita que cobre a cena (Veo: 4, 6 ou 8 s; HeyGen: 5 a 30 s; Grok: 1 a 15 s). Custo do clipe: segundos cobrados × preço por segundo da faixa.
2. **Outros custos**, com a decisão de onde cada um veio:
   - música gerada: US$ 0,08 com a duração exata ou US$ 0,04 com 30 s fixos; livre ou do usuário, US$ 0;
   - voz gerada: cerca de US$ 0,01 por minuto de fala; local ou do usuário, US$ 0;
   - imagens geradas: cerca de US$ 0,01 cada; na faixa 1, cada clipe precisa de uma imagem inicial, que pode ser uma foto real, de graça;
   - efeitos gerados: US$ 0,0025 por segundo; os da biblioteca e os sintetizados são grátis.
3. **Margem da ferramenta:** o `generate.mjs` reserva 10% a mais do que estima. Por isso o orçamento mínimo de cada linha é o custo previsto × 1,1. O gasto real costuma ficar perto do previsto.
4. **Refações:** clipe de IA às vezes sai com defeito: assunto errado, mão ou rosto deformado, texto escrito na imagem, física estranha. O produtor refaz cada item no máximo 3 vezes, e cada refação custa o mesmo que o clipe. Uma refação só acontece se couber no orçamento: o `generate.mjs` recusa qualquer geração que passe dele. Sem sobra, um clipe com defeito vai como saiu.
5. **Tabela por faixa**, com a margem incluída:
   - só gerar;
   - mais uma refação da cena-herói;
   - mais uma refação a cada 3 clipes, arredondando para cima.

## 5. O que esperar do resultado

Descreva cada faixa com estas peças, em palavras simples. São expectativas, não garantias: a nota é a média de muitos pedidos.

| Situação | O que esperar |
|---|---|
| sem nota no placar | qualidade desconhecida; trate como teste: cenas simples, sem pessoas em primeiro plano, contando com refazer |
| nota abaixo de 1000 | bom em paisagem, céu, mar, objeto e movimento lento; em ação, multidão, mãos e física (água, tecido, fumaça) erra com mais frequência e às vezes ignora parte do pedido |
| nota de 1000 a 1149 | movimento e física convincentes na maior parte das cenas; rostos e mãos melhores; segue bem o pedido; ainda erra em cenas complexas |
| nota de 1150 para cima | o topo do placar, o mais perto de "parece filmado" |
| 480p | ampliado para 1080p fica mole, sem detalhe fino; passa em cena escura, rápida, com grão, desfocada ou atrás de texto |
| 720p ou 768p | nítido o bastante para celular e YouTube |
| exige imagem inicial | anima uma foto ou imagem parada; o movimento é curto e fica dentro do que a imagem mostra; cada clipe precisa de uma foto real ou de uma imagem gerada antes |
| durações fixas ou mínimo de 5 s | cena curta paga a duração mínima |
| sem seed | refazer não reproduz o resultado |

- Compare as faixas pela nota: "a faixa 4 é preferida em cerca de X% das comparações contra a 3".
- Se a faixa 4 não for claramente melhor que a 3 (25 pontos ou menos), diga: pagar mais nem sempre compra qualidade.

## 6. Pergunta R3 · Orçamento

```
**Pergunta {n} de ~{total} · Produção**
Anotado: {eco da resposta anterior}

**Quanto você topa gastar neste vídeo, no máximo, já contando as refações?**

{Por que importa: 2 a 4 frases sobre refações e margem, como na seção 4.}

A conta do vídeo:
- Clipes: {k} clipes, {s} segundos gerados.
- Outros custos: {item: valor (decisão de origem)}; grátis: {o que sai sem IA}.

| Faixa | Só gerar | + refazer a cena-herói | + refazer {r} clipes |
|---|---|---|---|
| 1) ~1 centavo/s | US$ ... | US$ ... | US$ ... |
| 2) ~2 centavos/s | ... | ... | ... |
| 3) ~3 centavos/s | ... | ... | ... |
| 4) 4 centavos/s ou mais | ... | ... | ... |

Valores com a margem de 10% que a ferramenta reserva. O limite atual é de US$ {limite} por versão do vídeo.

- **A) US$ {v1}**: paga {o que esse valor destrava}.
- **B) US$ {v2}**: paga ...
- **C) US$ {v3}**: paga ...
- **D) US$ {limite}, o limite atual**: paga ...
- **E) Outro valor**: diga quanto.

Escolha a letra ou diga o valor. Com **R** ou **não sei**, uso o limite atual. **volta** refaz a anterior.
```

- **Opções:** valores redondos, múltiplos de US$ 0,25, tirados da tabela: o menor que paga uma faixa com a refação da cena-herói, os que destravam a refação da cena-herói em cada faixa seguinte e o limite atual. Corte as que passam do limite e as repetidas.
- **Limite:** `budget.max_cap_usd` em `C:/Users/matheus.pires/.kiro/video-workflow/config/video-workflow.json` (hoje US$ 1,50), ou o crédito da chave, se for menor. O diretor não edita esse arquivo.
  - Pedido acima do limite: diga o limite e como subir (o usuário muda `max_cap_usd` e `default_cap_usd` nesse arquivo). Ofereça duas saídas: seguir com o limite ou esperar a mudança.
  - Pedido acima do crédito da chave: diga quanto resta e use o crédito como limite.
- **Orçamento menor que a faixa mais barata:** diga o que pode sair sem IA (`sem-ia.md`) ou ficar mais curto para caber, e pergunte de novo.
- **No plano:** `budget.cap_usd` recebe o valor; `notes_for_producer` diz a ordem das refações (a cena-herói primeiro).

## 7. Pergunta R4 · Faixa de preço

```
**Pergunta {n} de ~{total} · Produção**
Anotado: orçamento de US$ {b}.

**Em qual faixa de preço os clipes devem ser gerados?**

{Por que importa: 2 a 4 frases sobre preço, nota e resolução.}

| Faixa | Modelo | Orçamento mínimo | Cabe nos seus US$ {b}? | Refações que a sobra paga | Nota |
|---|---|---|---|---|---|
| 1) ~1 centavo/s | ... | US$ ... | sim | ... | ... |
| 2) ~2 centavos/s | ... | ... | ... | ... | ... |
| 3) ~3 centavos/s | ... | ... | ... | ... | ... |
| 4) 4 centavos/s ou mais | ... | ... | ... | ... | ... |

- **1)** {o que esperar, em 1 ou 2 frases}
- **2)** ...
- **3)** ...
- **4)** ... {quanto ela ganha da 3 e das outras faixas com nota, nas comparações; se não couber, as saídas}
- **Do seu jeito:** faixas diferentes por cena, como a 4 só na cena-herói e a 2 nos fundos.

Escolha o número da faixa. Com **R** ou **não sei**, uso a mais alta que cabe no orçamento com uma refação da cena-herói. **volta** refaz a anterior.
```

- "Refações que a sobra paga": (orçamento − orçamento mínimo) ÷ (custo de um clipe da faixa × 1,1), arredondado para baixo, em clipes da duração mais comum do roteiro.
- Faixa que não cabe: diga quanto custaria e as saídas: a mesma faixa numa resolução menor; essa faixa só na cena-herói, com outra faixa no resto; menos segundos gerados, trocando cenas de pouca ação por código ou material real; ou um orçamento maior.
- **No plano:** `scenes[].generation.model`, `generation.resolution`.

## 8. Padrões para R, não sei e sem perguntas

- **Orçamento:** o limite atual (US$ 1,50, ou o crédito da chave, se for menor).
- **Faixa:** a mais alta que cabe no orçamento com uma refação da cena-herói; se nenhuma couber assim, a mais alta que cabe só gerando.
- Registre os dois em `brief.assumptions`.

## 9. Riscos que mudam a escolha

- **Duração mínima:** com mínimo de 5 s, uma cena de 3 s paga 5 s.
- **Durações fixas** (Veo: 4, 6 ou 8 s): a sobra cortada também é paga.
- **Sem seed** (`"seed": false`): refazer não reproduz o resultado.
- **Exige imagem** (`"needs_image": true`): o clipe anima uma imagem, e o `first_frame` do plano precisa ser uma foto de `brief.user_assets` (do cliente ou de banco livre) ou uma cena `ai_image` do roteiro, que também aparece no vídeo. Combina com dar movimento a fotos reais. O preço com imagem sai no `estimate`.
- **Formatos:** alguns modelos só fazem 16:9. A variante 9:16 com `fit: "blur"` sai do 16:9 e não depende disso; um 9:16 nativo depende.
- **Modelo novo no fluxo:** o `estimate` pode recusar o modelo ("cobra por tokens ou por um SKU desconhecido"). Nesse caso, use outro modelo da mesma faixa e conte a troca na entrega.
