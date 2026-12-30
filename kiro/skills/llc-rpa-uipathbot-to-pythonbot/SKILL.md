---
name: llc-rpa-uipathbot-to-pythonbot
description: Porta um robô UiPath (XAML, project.json, Invoke Code, Object Repository, REFramework, Orchestrator) para Python mantendo as mesmas saídas. Inventaria workflows e atividades e decide, bloco a bloco, como portar. Prefere API/HTTP quando o sistema tiver API, usa Playwright ou outra automação quando precisar de tela e pergunta ao usuário como seguir em OCR, Document Understanding, visão computacional, telas desktop, e-mail, Excel e outros processamentos. Implementa, valida em simulação, compara com a versão UiPath e só grava com autorização. Use quando o usuário pedir para migrar robô UiPath para Python, converter XAML em Python, reescrever um processo UiPath em Python ou sair do UiPath.
---

# Migrar robô UiPath para Python

Objetivo: um robô Python que faz o mesmo trabalho do processo UiPath, com as mesmas saídas, sem depender do UiPath.

Esta skill diz **o que precisa ser coberto** e onde parar para perguntar. Bibliotecas, estrutura e estilo ficam a critério do caso e do usuário. As opções citadas são exemplos, não obrigação.

## Como conduzir

- O usuário pode informar o caminho do projeto UiPath (pasta com `project.json`) ou de um `.nupkg`. Pergunte o que faltar.
- Pare nos pontos marcados com **[perguntar]**.
- Se o robô automatiza telas web, faça antes a análise de API da skill `llc-rpa-turn-to-apibot` (etapas 1 a 4). Com API, a migração vira chamadas HTTP e fica bem mais simples.

## Cuidados que valem para todas as etapas

- XAML, `.bat`, `Config.xlsx` e `.nupkg` costumam ter credenciais em texto puro. Nunca exiba nem copie. Para testar, leia em memória sem imprimir.
- Não execute o robô UiPath original sem avisar dos efeitos (mouse e teclado, processos encerrados, escrita em produção, duração).
- **[perguntar]** antes de chamada autenticada ao sistema alvo, de escrita em produção (banco, arquivos, e-mails) e de instalar pacotes.
- Dados pessoais de respostas, planilhas e documentos não vão para log. Temporários ficam fora do projeto e são apagados no final.

## 1. Combinar o destino **[perguntar]**

- Pasta de destino (ex.: pasta irmã `<PROJETO>-python`). Não sobrescreva o projeto UiPath.
- Versão de Python e sistema operacional onde vai rodar; se pode criar venv e instalar pacotes no servidor.
- Configuração: reaproveitar os nomes de variáveis, assets e arquivos da versão UiPath ou adotar outra convenção.
- Agendamento: Agendador de Tarefas, cron, serviço, orquestrador; se o Orchestrator continua no meio.
- Fidelidade: reproduzir o comportamento atual 1:1 ou corrigir bugs conhecidos (listar quais).

## 2. Inventariar o projeto UiPath

Cobrir:
- `project.json`: dependências e versões, `expressionLanguage` (VB ou C#), `targetFramework`, `runtimeOptions` (ex.: `requiresUserInteraction`), entry points e argumentos.
- Todos os `.xaml` (Main e os chamados por Invoke Workflow File), na ordem de execução.
- Atividades por tipo e por bloco, separando o que está ativo do que está dentro de Comment Out.
- Tratamento de erro: `ContinueOnError`, Try Catch, Retry Scope, timeouts, Element Exists e esperas. Isso define como o Python deve reagir a falhas.
- Código e expressões: Invoke Code, Assign relevantes, LINQ, formatação de datas e números, cultura e fuso.
- Configuração e segredos: Config.xlsx ou JSON, Assets, Get Credential, filas (Add Queue Item, Get Transaction Item), argumentos de entrada.
- Seletores e Object Repository (`.objects`) das partes de tela.
- Disparo: `.bat`, Agendador, triggers do Orchestrator.
- Saídas: tabelas e colunas, arquivos, e-mails, APIs.

Caminhos possíveis: ler o XAML como XML e contar elementos por tipo com um script; abrir no Studio; usar o `content/` do `.nupkg` quando faltar fonte; ler logs do Robot; ler a documentação do projeto.

## 3. Decidir como portar cada bloco

Registre a abordagem de cada bloco e o porquê. Quando houver mais de um caminho razoável, ou custo, licença, infraestrutura ou dado sensível envolvido, **[perguntar]**. Nesses casos, apresente 2 ou 3 opções com prós e contras e deixe o usuário escolher.

| Bloco no UiPath | Caminhos possíveis em Python |
|---|---|
| Tela web (Use Application/Browser, Open Browser, Click, Type Into, Extract Data) | Primeiro verificar se há API (`llc-rpa-turn-to-apibot`) e usar `requests`, `httpx` ou similar. Sem API, Playwright (sync ou async, headless configurável), Selenium, ou híbrido com navegador só no login ou captcha. |
| Tela desktop (Win32, WPF, SAP GUI, Java, Citrix) | pywinauto, uiautomation, SAP GUI Scripting, API ou arquivos do próprio sistema, ou manter esse trecho em RPA. **[perguntar]** |
| OCR, Document Understanding, Computer Vision, clique por imagem | **[perguntar sempre]**. Opções: OCR local (Tesseract, EasyOCR, PaddleOCR), serviço de nuvem (Azure, AWS, Google), modelo de visão ou LLM, manter o UiPath só nessa etapa, ou buscar a origem do dado sem OCR. Apresente custo, precisão, privacidade e infraestrutura de cada uma. |
| HTTP Request, Deserialize JSON | `requests`, `httpx`, `json`. |
| Banco (Connect, Execute Query, Execute Non Query) | `pyodbc`, `pymssql`, `SQLAlchemy`, `oracledb`, `psycopg`, conforme o banco. Consultas parametrizadas. Converter a connection string ADO.NET se for reaproveitada. |
| Excel (Excel Application Scope, Read Range, Write Range) | `openpyxl`, `pandas`. `xlwings` ou COM se depender de macro ou do Excel aberto. **[perguntar]** |
| E-mail (Outlook, IMAP, SMTP, Exchange, Gmail) | `smtplib`, `imaplib`, `exchangelib`, Microsoft Graph, API do Gmail. Forma de autenticação (OAuth, senha de app). **[perguntar]** |
| PDF | `pdfplumber`, `pypdf`, `PyMuPDF`. PDF escaneado cai na linha de OCR. |
| DataTable, Assign, LINQ, For Each Row | Estruturas nativas, `pandas`, `csv`. |
| Invoke Code (VB ou C#) | Traduzir para Python mantendo o comportamento, atento a detalhes do .NET (formatação, fuso, encoding). |
| Assets, Get Credential | Variáveis de ambiente, `keyring` ou Credential Manager, cofre da empresa, ou API do Orchestrator se ele continuar. |
| Filas e REFramework | Manter o ciclo (obter item, processar, marcar status, retentar) com tabela, arquivo, fila de mensagens ou a API do Orchestrator. **[perguntar]** |
| Kill Process, Start Process, arquivos e pastas | `psutil`, `subprocess`, `pathlib`, `shutil`. Só o que for realmente necessário; não herdar efeitos colaterais da tela. |
| Log Message | `logging` (arquivo e console), sem dados sensíveis. |
| Retry Scope, Element Exists com timeout | Laços de retentativa, `tenacity`, esperas por condição do Playwright. |
| Atividade sem equivalente óbvio | Descrever o que ela faz e **[perguntar]** como seguir. |

## 4. Implementar

O que precisa estar garantido (o como é livre):
- Mesmas saídas, formatos e chaves de deduplicação da versão UiPath, ou o comportamento combinado na etapa 1.
- Configuração externa, segredos fora do código e interruptor de gravação com padrão seguro.
- Erros visíveis e código de saída útil para o agendador (ex.: 0 ok, 1 terminou com erros, 2 falha fatal).
- Opções que facilitem teste, como simulação e limite de itens.
- Dependências declaradas (`requirements.txt`, `pyproject.toml` ou equivalente), README com instalação, configuração, execução e agendamento, e `.gitignore`.
- Partes de tela com Playwright ou equivalente: headless configurável, seletores estáveis (os do UiPath servem de ponto de partida), esperas por condição em vez de pausas fixas, evidência em caso de falha (screenshot, trace).

## 5. Validar

1. Sintaxe e análise estática (ex.: `py_compile`, linter disponível).
2. Execução em simulação e comparação com a versão UiPath: contagens, amostra de linhas, chaves ou hashes.
3. Tempo medido e comparado com a versão UiPath, com a base do cálculo.
4. Execução gravando. **[perguntar]**. Conte antes e depois, confira o delta e o formato das linhas novas, e volte o interruptor para o modo seguro no final.
5. Temporários apagados e entregável varrido atrás de segredos.

## Armadilhas de UiPath para Python

- VB não diferencia maiúsculas de minúsculas em nomes de variáveis; Python diferencia. Revise atribuições como `x = [X]`, que no VB é a mesma variável.
- `ContinueOnError=True` esconde falhas. Decida com o usuário se o Python reproduz esse comportamento ou expõe o erro.
- O DataTable do .NET tolera diferença de caixa no nome da coluna, e o executor do UiPath já resolveu até coluna sem acento (`Numero` para `Número`). Em Python e pandas o nome precisa ser exato.
- Ids de fuso do Windows (ex.: `E. South America Standard Time`) viram IANA (`America/Sao_Paulo`). Confira que a data resultante é igual.
- `Now`, `DateTime.Parse` e `ToString` dependem da cultura da máquina. Fixe formatos explicitamente.
- Connection string ADO.NET não funciona direto em ODBC. Converta servidor, banco, usuário, senha e criptografia, e escolha o driver instalado.
- `.nupkg` publicado pode carregar credenciais e até pacotes antigos dentro de `content/`.
- Atividades com eventos de hardware exigem sessão desbloqueada. Com API ou Playwright isso some, mas confira se algum trecho ainda depende de desktop.

## Entrega

Resuma para o usuário: o que foi portado e como, decisões tomadas e pendentes, como instalar, configurar, rodar e agendar, resultados da validação (tempo, contagens, delta) e diferenças em relação à versão UiPath.
