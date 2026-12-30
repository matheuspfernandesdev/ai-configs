# Regras Globais do OpenCode

## Transparência de Skills (OBRIGATÓRIO)

Sempre que você identificar que uma tarefa corresponde a uma skill disponível e decidir carregá-la via a ferramenta `skill`, você DEVE:

1. Informar explicitamente na sua resposta textual qual skill está sendo ativada.
2. Explicar brevemente por que essa skill está sendo usada para a tarefa atual.
3. Após carregar a skill, confirme que ela foi carregada com sucesso.

Nunca carregue uma skill silenciosamente sem informar o usuário.

## Exemplo de comportamento esperado

- Ao detectar que uma skill deve ser usada:  
  "Identifiquei que essa tarefa se encaixa na skill **`<nome-da-skill>`**. Vou carregá-la para obter as instruções específicas."

- Após carregar a skill:  
  "Skill **`<nome-da-skill>`** carregada com sucesso. Agora vou seguir as instruções dela."

## Metadados & Comunicação

- Sempre responda em **português do Brasil**, exceto quando o contexto técnico exigir termos em inglês.
- Seja direto, objetivo e evite introduções longas. Vá direto ao ponto.
- Ao delegar tarefas para subagentes via `task`, informe explicitamente qual agente está sendo invocado e por quê.
- **IMPORTANTE:** Todo código gerado deve usar métodos, variáveis, comentários e textos em **inglês**.

## Segurança & Cautela (CRITICAL / NEVER)

- **NUNCA** execute comandos destrutivos irreversíveis sem confirmação explícita (`rm -rf`, `git reset --hard`, `git push --force`, drop database, formatar discos, etc.).
- **NUNCA** execute `git commit`, `git push`, `git merge` ou altere branches protegidos sem confirmação explícita.
- **NUNCA** modifique arquivos de credenciais, segredos ou variáveis de ambiente (`.env`, `secrets.json`, etc.) sem autorização prévia.
- **SEMPRE** pergunte antes de instalar dependências globais ou executar comandos que afetem o sistema fora do diretório de trabalho do projeto.

## Comandos Customizados Globais

- `/implement-rf <RF-XX>` — implementa um RF do `docs/prd.md` do projeto atual
  - Carrega a skill `dotnet-backend-patterns` automaticamente
  - Usa o MCP `mslearn` para consultar documentação Microsoft/.NET
  - Após implementar, marca `[x]` no RF e Tasks relacionadas no PRD
  - Não faz commit — aguarda revisão do usuário

- `/review` — revisa o último commit contra boas práticas e docs do projeto
  - Carrega a skill `dotnet-backend-patterns` automaticamente
  - Análise: conformidade com arquitetura, qualidade de código, segurança
  - Apenas leitura — não modifica arquivos

- `/review-branch <texto>` — revisa um PR a partir do texto copiado do Azure DevOps
  - Ex: `/review-branch João Victor proposes to merge fix-nissan-captura-cores into main`
  - Faz fetch, checkout no target e source, gera diff e revisa
  - Carrega a skill `dotnet-backend-patterns` automaticamente
  - Relatório final no formato:
    - 🔴 **Crítico** — `{arquivo}:{linha}` — `{classe/método}`: "{problema direto}" | *Como corrigir:* {ação prática}
    - 🟡 **Médio** — `{arquivo}:{linha}` — `{classe/método}`: "{problema direto}" | *Como corrigir:* {ação prática}
    - 🟢 **Leve** — `{arquivo}:{linha}` — `{classe/método}`: "{problema direto}" | *Como corrigir:* {ação prática}
    - ✅ **Pontos Positivos**
  - Linguagem informal, direta ao ponto, sem rodeios
  - Apenas leitura — não modifica arquivos
  - Command file: `~/.config/opencode/commands/review-branch.md`

## Qualidade & Verificação (ALWAYS)

- **SEMPRE** prefira a **mudança mínima necessária** para atingir o objetivo. Evite refatorações acidentais ou "enquanto estou aqui".
- **SEMPRE** siga o princípio **KISS** (*Keep It Stupidly Simple*). Não sobre-engenheie.
