---
name: llc-rpa-turn-to-apibot
description: Migra um robô RPA de tela (UiPath, Selenium, Playwright, Puppeteer, Power Automate, Python, .NET, Java ou qualquer outra stack) para chamadas de API/HTTP, sem navegador. Analisa o código do robô e as telas que ele acessa, procura a API interna do sistema pelo modo desenvolvedor (Network/XHR, bundle JS, HAR), pede credenciais e autorização antes de qualquer chamada autenticada, confere se a API devolve exatamente o que o robô grava hoje, implementa a nova versão e valida em simulação antes de gravar. Use quando o usuário pedir para migrar robô de tela para API, tirar o navegador do robô, trocar cliques por chamadas HTTP, descobrir se o sistema tem API escondida, ou quando o robô de tela for lento ou quebrar ao perder o navegador. Para portar um robô UiPath para Python use llc-rpa-uipathbot-to-pythonbot, que reaproveita esta análise.
---

# Migrar robô de tela para API

Objetivo: um robô que obtém os mesmos dados e grava exatamente as mesmas saídas que o robô de tela, chamando a API do sistema em vez de dirigir a interface.

Esta skill diz **o que precisa ser coberto** e onde parar para perguntar. Ferramentas, linguagem e desenho da solução ficam a critério do caso e do usuário. Os caminhos citados em cada etapa são opções, não obrigação.

## Como conduzir

- O usuário pode informar, junto do comando, o caminho do projeto do robô, a URL do sistema ou os dois. Pergunte o que faltar.
- Siga as etapas em ordem, adaptando. Aproveite o que já estiver documentado no projeto (README, AGENTS.md, docs) e aprofunde onde houver dúvida.
- Em cada etapa, diga qual caminho escolheu e por quê, com base no que existe no ambiente (sistema operacional, ferramentas instaladas, acessos).
- Pare nos pontos marcados com **[perguntar]**.

## Cuidados que valem para todas as etapas

- **Credenciais.** Nunca exiba, nem copie para documentação, commit, log ou código novo. Se estiverem no projeto antigo, leia em memória por script e mostre só um indicador (tamanho, "definido"). Se o usuário for fornecer outras, sugira variável de ambiente em vez de colar no chat. Código novo lê de variável de ambiente, cofre, asset ou credential manager.
- **Sistema alvo.** Chamada autenticada só com autorização **[perguntar]**, de preferência só leitura. Avise os riscos: derrubar a sessão do robô que está em produção, consumir rate limit, deixar rastro de acesso.
- **Destino (banco, arquivo, API, e-mail).** Só leitura até o usuário liberar escrita **[perguntar]**. Ao gravar, conte antes e confira o delta depois.
- **Robô antigo.** Não execute o robô nem os scripts dele sem avisar dos efeitos colaterais (matar navegadores, usar mouse e teclado, desmapear unidades de rede, gravar em produção, demorar horas).
- **Dados sensíveis.** Respostas da API podem trazer dados pessoais, senhas e tokens. Não grave o JSON bruto em log. Guarde dumps fora do projeto e apague no final.

## 1. Entender o robô atual

Objetivo: saber o que ele faz, de onde lê, onde grava e como.

Cobrir:
- Fluxo completo: login, navegação, filtros, paginação, detalhe, extração, laços, tratamento de erro, re-login.
- Telas ou URLs acessadas e o que sai de cada uma (colunas, campos, textos).
- Saída: destino, colunas, formatos, o que fica vazio ou nulo, chave de deduplicação (no código ou no banco).
- Onde ficam configuração e credenciais, sem mostrar valores.
- Efeitos colaterais e bugs conhecidos. **[perguntar]** se a nova versão deve corrigir ou reproduzir cada um.

Caminhos possíveis: ler o fonte em qualquer linguagem (XAML, .py, .cs, .java, .js); contar atividades ou chamadas por tipo com um script; abrir pacotes compilados (.nupkg, .jar, .dll) quando faltar fonte; ler logs de execução; perguntar ao usuário.

## 2. Procurar a API sem credenciais

Objetivo: achar a origem real dos dados de cada tela.

Cobrir, para cada tela da etapa 1:
- Se os dados vêm no HTML (renderização no servidor, JSON embutido) ou chegam por XHR/fetch.
- Endpoints de login, lista, filtro, paginação e detalhe: método, URL, corpo, parâmetros, formato da resposta.
- Autenticação: cookie de sessão, Bearer/JWT, API key, CSRF, 2FA, captcha, SSO/OAuth.
- Proteções: anti-bot (Cloudflare, DataDome, Akamai e similares) e limites (`X-RateLimit-*`, `Retry-After`, HTTP 429).
- Como o front transforma o dado antes de exibir. É o ponto que mais quebra migração: qual campo alimenta cada coluna, formatação de data e hora e o fuso usado, campo alternativo (ex.: mostrar B quando A estiver vazio), concatenações, tradução de códigos (ex.: situação 2 = Ativo), colunas que são só o número da linha.

Caminhos possíveis, do mais barato ao mais caro (use quantos precisar):
- Baixar a página de login ou da aplicação e olhar cabeçalhos, cookies e scripts carregados.
- Baixar os bundles JS e procurar rotas (`/api/`, `graphql`, `fetch(`, `axios`, `baseURL`), o fluxo de login, interceptors que injetam token, filtros de formatação e o template das tabelas.
- Sondar endpoints sem credencial para confirmar o comportamento, sem enviar login real. Exemplo em Laravel: corpo vazio no login com 422 indica validação sem CSRF, e 419 indica CSRF exigido. Rota protegida respondendo 401 em JSON indica API stateless.
- Modo desenvolvedor do navegador: pedir ao usuário um HAR (F12 → Network → executar o fluxo → Save all as HAR) ou "Copy as cURL" das chamadas, quando a análise estática não bastar ou o site exigir sessão.
- App desktop: capturar o tráfego (Fiddler, mitmproxy, Wireshark) e ver se o app fala com um serviço ou banco acessível. App mobile: proxy no celular.
- Documentação pública ou de parceiros, exportações (CSV, relatórios), webhooks, notificações por e-mail.
- Automação de navegador só como ferramenta de descoberta (capturar requests), nunca como pré-requisito.

## 3. Veredito e plano

Entregue ao usuário, com evidência (endpoint, status HTTP, trecho de código):
- Veredito: só API, híbrido (navegador apenas numa etapa isolada, como login com captcha) ou só tela (justificado por exclusão).
- Mapa tela → endpoint → campo, com o de-para de cada coluna que o robô grava hoje.
- Riscos e lacunas: 2FA, limites, campos que não batem, anti-bot.
- O que falta confirmar com chamada autenticada. **[perguntar]** se pode fazer chamadas autenticadas de leitura e com quais credenciais (as que o robô já usa, lidas em memória, ou outras).

Se faltar evidência, diga o que falta (ex.: um HAR) em vez de chutar.

## 4. Confirmar com chamadas autenticadas (só leitura)

Objetivo: provar que a API devolve exatamente o que o robô grava.

Cobrir:
- Login e ciclo do token: validade, renovação, comportamento em 401, limite de logins.
- Paginação completa (total, última página) e uma amostra de detalhes com itens novos e antigos.
- Comparação com o destino real, só leitura: esquema, chaves únicas, colunas calculadas, triggers. Reproduza a chave de deduplicação a partir da API e confirme que as linhas já gravadas batem uma a uma: formato de data, fuso, espaços, quebras de linha, acentos e codepage da coluna.
- Explicação de cada grupo que não bater (ex.: itens criados depois da última execução do robô).
- Regras sensíveis: mostre um exemplo concreto (id, valores crus da API, o que a tela deve mostrar) para o usuário conferir visualmente. **[perguntar]** se ele quer conferir antes de seguir.

Caminhos possíveis: script descartável em qualquer linguagem disponível, dumps temporários fora do projeto (apagados depois), consultas SELECT parametrizadas.

## 5. Implementar a nova versão

**[perguntar antes de escrever código]**:
- Stack e estrutura. Ponto de partida sugerido: a mesma plataforma e linguagem do robô atual, mantendo a estrutura e tirando só a parte de tela. Quem decide é o usuário.
- Pasta de destino (ex.: pasta irmã `<PROJETO>_2.0`). Não sobrescreva o robô antigo.
- Convenção de configuração: nomes de variáveis de ambiente (ex.: um prefixo do time), arquivo de config ou argumentos, e como ligar a gravação.

O que a nova versão precisa garantir (o como é livre):
- Mesmas saídas, no mesmo formato e com a mesma chave de deduplicação. O que era nulo ou vazio continua assim, salvo decisão do usuário.
- Segredos fora do código e configuração externa.
- Interruptor de gravação com padrão seguro (simulação) fora de produção.
- Erros visíveis. Duplicata de chave pode ser contada e ignorada; qualquer outro erro é logado e aparece no status ou no código de saída.
- Resiliência: token reaproveitado, novo login em 401 repetindo o item atual, respeito ao rate limit (pausa entre chamadas, 429 com `Retry-After`), timeouts.
- Logs com início, progresso e resumo (lidos, inseridos, duplicados, erros), sem dados sensíveis.
- Nenhum efeito colateral herdado da tela (matar navegador, exigir sessão desbloqueada, mapear unidade de rede).
- Documentação curta: o que faz, configuração, como rodar local e no servidor, diferenças em relação à versão antiga.

Se o usuário quiser, ofereça cadastrar a configuração no ambiente dele (ex.: variáveis de usuário), sem exibir valores e com a gravação desligada.

## 6. Validar e medir

1. Build ou análise estática da stack. Analisadores podem não compilar código embutido (ex.: blocos de código dentro de workflows de RPA); o teste que vale é executar.
2. Execução completa em simulação, cronometrada. Confira as contagens com a etapa 4.
3. Comparação de tempo com o robô de tela, usando dados reais (logs, itens por minuto medidos). Mostre a base do cálculo.
4. Execução gravando. **[perguntar]**, porque é escrita em produção. Conte antes e depois, confira que o delta bate com os inseridos reportados, confira o formato das linhas novas e volte o interruptor para o modo seguro no final, mesmo se der erro.
5. Apague temporários e varra o entregável atrás de segredos.

## Armadilhas já encontradas

- **Deadlock sync-over-async.** `.Result` ou `GetAwaiter().GetResult()` dentro de runtimes com contexto de sincronização (executores de RPA, aplicações com UI) pode travar para sempre. Use a API síncrona do cliente HTTP ou rode de forma assíncrona de verdade.
- **Variável de ambiente invisível.** Processos filhos de um serviço que já estava no ar não enxergam variáveis criadas depois. Leia também os escopos de usuário e máquina (no Windows, o registro) ou reinicie o serviço.
- **Limite de login baixo** (ex.: 10 por janela). Logue uma vez e reaproveite o token.
- **Data e fuso.** Um minuto ou um fuso diferente da tela muda a chave e duplica o histórico inteiro.
- **Codepage da coluna.** Collation e codepage do destino mudam o hash. Compare depois de converter o texto para o codepage da coluna.
- **Campo alternativo do front.** Usar só o campo principal perde o texto livre (ex.: opção "Outros") e pode colidir na chave única.
- **Re-login no meio do laço** não pode pular o item atual.
- **Erro engolido.** Opções como "continuar em caso de erro" escondem falhas e fazem o job terminar "com sucesso" sem gravar nada.

Se a nova versão continuar em UiPath e o XAML for escrito fora do Studio:
- Coloque o código multilinha do Invoke Code no atributo `Code`, com quebras como `&#xA;` (é assim que o Studio salva). Como conteúdo de elemento, as quebras somem e o runtime falha com `BC30205`.
- `UiPath.Studio.CommandLine analyze` valida o XAML, mas não compila o corpo do Invoke Code. Execute com `UiRobot execute` para ter certeza. `UiPath.Studio.CommandLine publish` gera o `.nupkg`.

## Entrega

Resuma para o usuário: veredito, o que foi construído e onde, como configurar, números medidos (tempo, contagens, delta), riscos que ficam e decisões pendentes.
