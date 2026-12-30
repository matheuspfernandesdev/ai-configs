# O que cada escolha provoca no visitante

Base para o "por que importa" das perguntas e para quando o usuário perguntar o porquê. Cite a fonte entre parênteses quando usar um dado. Linhas marcadas como **prática** são regras de ofício de design, não resultado de pesquisa: não as apresente como ciência.

## Fatos com fonte

| Tema | O que a pesquisa mostra | Fonte |
|---|---|---|
| Primeira impressão | Notas de beleza dadas a páginas vistas por 50 ms foram quase iguais às dadas com 500 ms: a impressão visual se forma antes da leitura. | Lindgaard e outros, 2006, *Behaviour & Information Technology* |
| Credibilidade | Em mais de 2.500 participantes, a aparência do site foi o item mais citado ao julgar se ele merece confiança (46,1% dos comentários), à frente da estrutura e do conteúdo. | Fogg e outros, 2003, Stanford |
| Primeira tela | 57% do tempo de leitura ficou na primeira tela e 74% nas duas primeiras. As pessoas rolam, mas a atenção cai a cada tela. | Nielsen Norman Group, 2018 |
| Celular | Cerca de 59% a 61% das páginas vistas no mundo são abertas no celular (setembro a novembro de 2026). | StatCounter Global Stats |
| Velocidade | Quando o carregamento passa de 1 para 3 segundos, a chance de a pessoa sair sobe 32%; mais da metade das visitas no celular é abandonada depois de 3 segundos. | Think with Google, 2017 |
| Cor e emoção | 128 anos de pesquisa mostram padrões estáveis: cores claras ligadas a emoções positivas e escuras a negativas; amarelo ligado a alegria, preto a tristeza. São associações, não reações automáticas. | Jonauskaite e Mohr, 2025, *Psychonomic Bulletin & Review* |
| Cor e cultura | Em 4.598 pessoas de 30 países, as associações se repetem pelo mundo, mas a língua e a geografia mudam o peso. O vermelho é a cor ligada ao mesmo tempo a uma emoção boa (amor) e a uma ruim (raiva). | Jonauskaite e outros, 2020, *Psychological Science* |
| Claro e escuro | Pessoas com visão normal leem e revisam texto melhor em fundo claro, inclusive as mais velhas; algumas pessoas com catarata se saem melhor no escuro. | Nielsen Norman Group, 2024; Piepenbrock e outros, 2013 |
| Fontes | Leitores atribuem personalidade às fontes de forma consistente (elegante, amigável, direta), e a fonte certa reforça o tom do texto. | Brumberger, 2003, *Technical Communication* |
| Fotos | Fotos de produtos e de pessoas reais são examinadas com atenção; fotos genéricas de banco com modelos são ignoradas. | Nielsen Norman Group, "Photos as Web Content" |
| Parallax | Sem diferença geral de experiência, mas o site com parallax pareceu mais divertido; dois participantes sentiram enjoo e tiveram problemas para usar. | Frederick, Mohler, Vorvoreanu e Glotzbach, 2015, *Journal of Usability Studies* |
| Carrossel automático | Uma participante não achou o que procurava, escrito em letra enorme no topo, porque o painel girou sozinho antes. | Nielsen Norman Group, "Auto-Forwarding Carousels" |
| Movimento e saúde | Parallax, carrossel automático e scroll sequestrado podem causar tontura, enjoo e enxaqueca em pessoas com distúrbios vestibulares; quem ativa "reduzir movimento" no aparelho deve ver a página parada. | Nielsen Norman Group, "Animation Duration" |
| Contraste | Texto normal precisa de contraste de pelo menos 4,5:1 com o fundo; texto grande, 3:1. | WCAG 2.2, critério 1.4.3 |
| Movimento automático | Conteúdo que se mexe sozinho por mais de 5 segundos precisa de um jeito de pausar ou parar. | WCAG 2.2, critério 2.2.2 (nível A) |
| Toque | Alvos de toque de 44 por 44 pontos são o mínimo recomendado pela Apple; a WCAG 2.2 exige ao menos 24 por 24 px. | Apple Human Interface Guidelines; WCAG 2.2, critério 2.5.8 |
| Linha de texto | Linhas de 45 a 75 caracteres são as mais confortáveis de ler; cerca de 66 é o ideal para texto corrido. | Bringhurst, *The Elements of Typographic Style* |

## Sensação: como cada uma aparece na página (prática)

| Sensação | Cor | Letra | Imagem | Espaço | Movimento |
|---|---|---|---|---|---|
| Confiança | poucas cores, sóbrias; um acento discreto | sem serifa sólida ou serifada sóbria; pesos médios | fotos reais da equipe e do lugar | generoso e regular | mínimo, só resposta ao toque |
| Acolhimento | tons quentes e claros, contraste moderado | humanista ou serifada suave; cantos arredondados | luz natural, pessoas reais, detalhe | generoso | suave e lento |
| Energia | uma cor forte e saturada com neutros firmes | grotesca pesada ou condensada; títulos enormes | ação, corte fechado, ângulos | denso e com ritmo | rápido e decidido, sem quicar |
| Desejo e exclusividade | contraste alto, poucas cores, preto ou creme profundo | serifada de alto contraste ou sem serifa fina | grande, com respiro, foco no detalhe | muito arejado | lento e preciso |
| Admiração e curiosidade | pela ideia visual; costuma pedir fundo escuro | marcante, usada como imagem | 3D, cena, ou tipografia que vira imagem | variado, de propósito | um momento marcante e a revelação no scroll |
| Clareza | neutros e uma cor de ação | sem serifa precisa, hierarquia clara | o produto ou a interface real | equilibrado e alinhado | só onde explica o que mudou |

## Correções gentis do senso comum

| O usuário diz | A verdade | Como responder |
|---|---|---|
| "Azul passa confiança." | Não existe cor que passe confiança sozinha; as associações mudam com o contexto e a cultura (Jonauskaite e outros, 2020). Confiança vem de aparência cuidada, informação clara e prova real (Fogg e outros, 2003). | Mantenha o azul se ele combinar com a marca, e explique que a confiança virá das fotos reais, da clareza e da prova. |
| "Fundo escuro é mais moderno e premium." | Escuro valoriza foto, vídeo e brilho, mas texto longo lê melhor em fundo claro (Nielsen Norman Group, 2024). | Ofereça escuro no topo e nas seções de imagem, e claro onde há leitura, ou escuro com texto curto e contraste alto. |
| "Quanto mais animação, mais impressionante." | Um momento bem feito marca mais do que efeitos espalhados, e movimento demais enjoa parte do público (Frederick e outros, 2015). | Escolha o momento marcante e deixe o resto quieto. |
| "Tem que caber tudo na primeira tela." | As pessoas rolam; a primeira tela precisa dizer o que é, para quem e qual o próximo passo (Nielsen Norman Group, 2018). | Topo com promessa, prova curta e botão; o resto embaixo, em ordem de importância. |
| "Coloca um carrossel no topo com tudo." | Carrossel automático esconde conteúdo e passa despercebido (Nielsen Norman Group). | Uma mensagem forte no topo; se o carrossel ficar, que gire só quando a pessoa pedir, ou que tenha botão de pausa (WCAG 2.2.2). |
| "Foto de banco com gente sorrindo resolve." | Fotos genéricas de banco são ignoradas (Nielsen Norman Group). | Peça fotos reais; sem elas, prefira lugar, objeto e detalhe, ou nenhuma foto. |
| "Quero o site em 3D para ficar moderno." | O 3D impressiona quando mostra algo do negócio; sem relação com o assunto vira enfeite caro e pesa no celular. | Pergunte o que o 3D mostra (M2) antes de decidir. |

## Padrões de página feita por IA

O usuário quer uma página que não pareça gerada por IA. Estes padrões aparecem em qualquer página quando ninguém decide; não os ofereça como opção, a não ser que o pedido peça. Fontes: skill `frontend-design` da Anthropic, README da skill `impeccable` e o teste lado a lado da Paralect.

- Fundo creme (perto de #F4F1EA) com serifada de alto contraste e acento terracota (perto de #D97757).
- Fundo quase preto com um único acento verde-ácido ou vermelhão.
- Gradiente roxo para azul, e texto com gradiente.
- Inter, Roboto, Arial ou Space Grotesk como fonte de tudo.
- Uma palavra do título destacada em itálico ou em outra cor.
- Etiqueta em CAIXA ALTA espaçada acima de cada título.
- Numeração 01 / 02 / 03 em coisas que não são uma sequência.
- Grade de cartões iguais (ícone, título, texto), cartão dentro de cartão, a mesma sombra cinza em tudo.
- Número grande com legenda pequena e estatísticas de apoio no topo.
- Seta "→" em todo link e botão; textos com " · " entre palavras.
- Texto cinza claro sobre fundo colorido.
- A mesma entrada de "aparecer subindo" em todas as seções.
- Depoimentos, números e logos de clientes inventados.

## Fontes

- Lindgaard, Fernandes, Dudek e Brown (2006). Attention web designers: You have 50 milliseconds to make a good first impression! https://www.tandfonline.com/doi/abs/10.1080/01449290500330448
- Fogg e outros (2003). How do users evaluate the credibility of Web sites? https://dl.acm.org/doi/10.1145/997078.997097
- Nielsen Norman Group (2018). Scrolling and Attention. https://www.nngroup.com/articles/scrolling-and-attention/
- StatCounter Global Stats. Desktop vs Mobile vs Tablet Market Share Worldwide. https://gs.statcounter.com/platform-market-share/desktop-mobile-tablet
- Think with Google (2017). Find out how you stack up to new industry benchmarks for mobile page speed. https://www.thinkwithgoogle.com/_qs/documents/1632/au-mobile-page-speed-new-industry-benchmarks.pdf
- Jonauskaite e Mohr (2025). Do we feel colours? A systematic review of 128 years of psychological research linking colours and emotions. https://link.springer.com/article/10.3758/s13423-024-02615-z
- Jonauskaite e outros (2020). Universal Patterns in Color-Emotion Associations Are Further Shaped by Linguistic and Geographic Proximity. https://pubmed.ncbi.nlm.nih.gov/32900287/
- Nielsen Norman Group (2024). Dark Mode vs. Light Mode: Which Is Better? https://www.nngroup.com/articles/dark-mode/
- Piepenbrock, Mayr, Mund e Buchner (2013). Positive display polarity is advantageous for both younger and older adults. https://www.tandfonline.com/doi/abs/10.1080/00140139.2013.790485
- Brumberger (2003). The Rhetoric of Typography: The Persona of Typeface and Text. https://www.researchgate.net/publication/233638038_The_Rhetoric_of_Typography_The_Persona_of_Typeface_and_Text
- Nielsen Norman Group. Photos as Web Content. https://www.nngroup.com/articles/photos-as-web-content/
- Frederick, Mohler, Vorvoreanu e Glotzbach (2015). The effects of parallax scrolling on user experience in web design. https://dl.acm.org/doi/10.5555/2817315.2817318
- Nielsen Norman Group. Auto-Forwarding Carousels and Accordions Annoy Users and Reduce Visibility. https://www.nngroup.com/articles/auto-forwarding/
- Nielsen Norman Group. Executing UX Animations: Duration and Motion Characteristics. https://www.nngroup.com/articles/animation-duration/
- W3C (2023). Web Content Accessibility Guidelines (WCAG) 2.2. https://www.w3.org/TR/WCAG22/
- Anthropic. frontend-design (skill). https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
- Paralect (2026). Top design skills for Claude Code, tested side by side. https://www.paralect.com/skills/top-design-skills
